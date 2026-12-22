// O PGlite tem uma conexão só. Para dois pedidos ao mesmo tempo é preciso um Postgres de verdade:
// este sobe um, só para o teste, com o que estiver instalado na máquina. Sem dependência nova: quem
// conversa com ele é o psql.
import { execFileSync, spawn } from "node:child_process";
import { chownSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { aplicarTudo } from "./banco.mjs";

const INSTALADOS = "/usr/lib/postgresql";

/** A pasta dos programas da versão mais nova instalada, ou nulo. */
export function acharPostgres() {
  if (!existsSync(INSTALADOS)) return null;
  const versoes = readdirSync(INSTALADOS).sort((a, b) => Number(b) - Number(a));
  return (
    versoes
      .map((versao) => join(INSTALADOS, versao, "bin"))
      .find((pasta) => existsSync(join(pasta, "initdb"))) ?? null
  );
}

/** O Postgres se recusa a rodar como root. */
function escolherUsuario() {
  if (process.getuid() !== 0) return {};
  const numero = (opcao) => Number(execFileSync("id", [opcao, "postgres"], { encoding: "utf8" }));
  return { uid: numero("-u"), gid: numero("-g") };
}

export async function subirPostgres(programas) {
  const usuario = escolherUsuario();
  const pasta = mkdtempSync(join(tmpdir(), "prancheta-pg-"));
  if (usuario.uid) chownSync(pasta, usuario.uid, usuario.gid);
  const dados = join(pasta, "dados");
  const opcoes = { ...usuario, cwd: pasta, stdio: "ignore" };
  const pgCtl = (...argumentos) =>
    execFileSync(join(programas, "pg_ctl"), ["-D", dados, "-w", ...argumentos], opcoes);

  execFileSync(
    join(programas, "initdb"),
    ["-D", dados, "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8", "-N"],
    opcoes,
  );
  // Só pela pasta, sem porta de rede.
  pgCtl("-o", `-c listen_addresses='' -c unix_socket_directories='${pasta}' -c fsync=off`, "start");

  const conexoes = [];
  const conectar = () => {
    conexoes.push(abrirConexao(join(programas, "psql"), pasta));
    return conexoes.at(-1);
  };
  async function descer() {
    for (const conexao of conexoes) conexao.fechar();
    pgCtl("-m", "immediate", "stop");
    rmSync(pasta, { recursive: true, force: true });
  }

  const admin = conectar();
  try {
    await aplicarTudo((sql) => admin.rodar(sql));
  } catch (erro) {
    // Migração com defeito: sem isto, o Postgres ficaria no ar e o teste nunca terminaria.
    await descer();
    throw erro;
  }

  return {
    admin,
    conectar,
    /** Espera até a conexão estar presa numa trava: a partir daí, a ordem dos dois está garantida. */
    async esperarTrava(conexao) {
      for (let vez = 0; vez < 200; vez++) {
        const presa = await admin.rodar(
          `select wait_event_type from pg_stat_activity where pid = ${await conexao.pid}`,
        );
        if (presa === "Lock") return;
        await esperar(25);
      }
      throw new Error("O pedido não ficou esperando o outro.");
    },
    descer,
  };
}

function abrirConexao(psql, pasta) {
  const processo = spawn(
    "sh",
    [
      "-c",
      'exec "$0" -X -q -A -t -v VERBOSITY=terse -h "$1" -U postgres postgres 2>&1',
      psql,
      pasta,
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  let saida = "";
  let avisar = () => {};
  processo.stdout.setEncoding("utf8").on("data", (pedaco) => {
    saida += pedaco;
    avisar();
  });

  let pedidos = 0;
  let fila = Promise.resolve();
  /** O que o banco respondeu. Falha com a mensagem dele. */
  function rodar(sql) {
    const fim = `--fim-${++pedidos}--\n`;
    const resposta = fila.then(async () => {
      saida = "";
      processo.stdin.write(`${sql}\n;\n\\echo ${fim}`);
      while (!saida.endsWith(fim)) await new Promise((resolver) => (avisar = resolver));
      const texto = saida.slice(0, -fim.length).trim();
      if (texto.includes("ERROR:")) throw new Error(texto);
      return texto;
    });
    fila = resposta.catch(() => {});
    return resposta;
  }

  return {
    rodar,
    pid: rodar("select pg_backend_pid()"),
    fechar: () => processo.stdin.end("\\q\n"),
    /** Um pedido do app que ainda não terminou: só `confirmar` o fecha. */
    async comecar(pessoa) {
      const sessao = JSON.stringify({ sub: pessoa, role: "authenticated" });
      await rodar(`begin; set local role authenticated;
        select from set_config('request.jwt.claims', '${sessao}', true)`);
    },
    confirmar: () => rodar("commit"),
  };
}
