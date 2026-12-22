// A API do Supabase em miniatura, por cima do banco dos testes: recebe o mesmo pedido que o app manda
// pela rede e o executa como a pessoa, com as permissões de verdade. Só o que a equipe usa.
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { aplicarTudo } from "../../banco/apoio/banco.mjs";

const SCHEMA = "prancheta";
const NOME = /^[a-z_]+$/;
const LEITURAS = ["GET", "HEAD"];
const COMPARACOES = { eq: "=", gt: ">" };
/** O que não é coluna no endereço de uma tabela. */
const DO_PEDIDO = ["select", "order", "offset", "limit", "columns"];
/** A API do Supabase corta a resposta aqui, sem avisar. */
const MAXIMO_DE_LINHAS = 1000;

/** O que a API responde a cada família de erro do Postgres. */
function escolherStatus(code, pessoa) {
  if (code === "42501") return pessoa ? 403 : 401;
  if (code === "23503" || code === "23505") return 409;
  return 400;
}

export async function criarApi() {
  const pg = new PGlite();
  await aplicarTudo((sql) => pg.exec(sql));
  /** Um id de pessoa por chave de acesso. */
  const sessoes = new Map();

  async function executar(pessoa, montar) {
    return pg.transaction(async (tx) => {
      const papel = pessoa ? "authenticated" : "anon";
      const dados = pessoa ? JSON.stringify({ sub: pessoa, role: papel }) : "";
      await tx.query("select set_config('request.jwt.claims', $1, true)", [dados]);
      await tx.exec(`set local role ${papel}`);
      return montar(tx);
    });
  }

  async function atender({ metodo, url, cabecalhos, corpo }) {
    const chave = cabecalhos.get("authorization")?.replace("Bearer ", "");
    const pessoa = chave ? sessoes.get(chave) : null;
    if (chave && !pessoa)
      return { status: 401, corpo: { code: "PGRST303", message: "JWT expired" } };
    assert.equal(
      cabecalhos.get(LEITURAS.includes(metodo) ? "accept-profile" : "content-profile"),
      SCHEMA,
    );
    const [, , , ...resto] = url.pathname.split("/");
    const preferencia = cabecalhos.get("prefer");
    try {
      return resto[0] === "rpc"
        ? await executar(pessoa, (tx) => chamar(tx, resto[1], corpo ?? {}, url, preferencia))
        : await executar(pessoa, (tx) =>
            tocarTabela(tx, resto[0], metodo, url, corpo, preferencia),
          );
    } catch (erro) {
      if (!erro.code) throw erro;
      const { code, message } = erro;
      return { status: escolherStatus(code, pessoa), corpo: { code, message } };
    }
  }

  return {
    /** A resposta a HEAD não tem corpo, nem quando é erro. */
    async atender(pedido) {
      const { corpo, ...resposta } = await atender(pedido);
      return pedido.metodo === "HEAD" ? resposta : { ...resposta, corpo };
    },
    /** Fora das permissões: monta o cenário e confere o que ficou gravado. */
    admin: async (sql, parametros) => (await pg.query(sql, parametros)).rows,
    /** Entra pela primeira vez, como o Google faria, e devolve a pessoa com a chave dela. */
    async cadastrar(nome, email = `${nome.toLowerCase().replaceAll(" ", ".")}@exemplo.test`) {
      const { rows } = await pg.query(
        `insert into auth.users (email, raw_user_meta_data)
         values ($1, jsonb_build_object('full_name', $2::text)) returning id`,
        [email, nome],
      );
      const chave = `chave-${rows[0].id}`;
      sessoes.set(chave, rows[0].id);
      return { id: rows[0].id, nome, email, chave };
    },
    /** Táticas e treinos direto no banco: levá-los do aparelho ainda não é desta camada. */
    async guardarTrabalho(equipe, taticas, treinos) {
      await pg.query(
        `insert into prancheta.tatica (equipe_id, id, nome, tipo, capa)
         select $1, 'tatica-' || n, 'Tática ' || n, 'ofensiva', '{"passo":0,"canto":[0,0]}'
         from generate_series(1, $2::int) n`,
        [equipe, taticas],
      );
      await pg.query(
        `insert into prancheta.treino
           (equipe_id, id, foco, dia, comeca, termina, local, cancelado)
         select $1, 'treino-' || n, 'Saída', '2026-12-21', '19:00', '20:00', 'Ginásio', false
         from generate_series(1, $2::int) n`,
        [equipe, treinos],
      );
    },
    encerrarSessao: (chave) => sessoes.delete(chave),
    /** A mesma pessoa entra outra vez. */
    abrirSessao: ({ chave, id }) => void sessoes.set(chave, id),
    fechar: () => pg.close(),
  };
}

/** A página pedida e, para quem pediu a conta, quantas são ao todo. */
function paginar(linhas, url, preferencia) {
  const de = Number(url.searchParams.get("offset") ?? 0);
  const pedidas = Number(url.searchParams.get("limit") ?? MAXIMO_DE_LINHAS);
  const pagina = linhas.slice(de, de + Math.min(pedidas, MAXIMO_DE_LINHAS));
  const total = preferencia?.includes("count=exact") ? linhas.length : "*";
  const faixa = pagina.length === 0 ? "*" : `${de}-${de + pagina.length - 1}`;
  return { status: 200, corpo: pagina, cabecalhos: { "content-range": `${faixa}/${total}` } };
}

async function chamar(tx, funcao, argumentos, url, preferencia) {
  const nomes = Object.keys(argumentos);
  [funcao, ...nomes].forEach((nome) => assert.match(nome, NOME));
  const { rows: achadas } = await tx.query(
    `select proretset as varias, prorettype::regtype::text as tipo from pg_proc
     where proname = $1 and pronamespace = $2::regnamespace`,
    [funcao, SCHEMA],
  );
  assert.equal(achadas.length, 1, `função ${funcao}`);
  const lista = nomes.map((nome, i) => `${nome} => $${i + 1}`).join(", ");
  const { rows } = await tx.query(
    `select * from ${SCHEMA}.${funcao}(${lista})`,
    Object.values(argumentos),
  );
  if (achadas[0].tipo === "void") return { status: 204 };
  if (achadas[0].varias) return paginar(rows, url, preferencia);
  return { status: 200, corpo: Object.values(rows[0])[0] };
}

async function tocarTabela(tx, tabela, metodo, url, corpo, preferencia) {
  const parametros = [];
  const por = (valor) => `$${parametros.push(valor)}`;
  const colunas = url.searchParams.get("select") ?? "*";
  [tabela, ...colunas.split(",").filter((coluna) => coluna !== "*")].forEach((nome) =>
    assert.match(nome, NOME),
  );

  if (metodo === "POST") {
    const nomes = Object.keys(corpo);
    nomes.forEach((nome) => assert.match(nome, NOME));
    const valores = Object.values(corpo).map(por);
    await tx.query(
      `insert into ${SCHEMA}.${tabela} (${nomes.join(", ")}) values (${valores.join(", ")})`,
      parametros,
    );
    return { status: 201 };
  }

  const mudancas = Object.entries(corpo ?? {}).map(([coluna, valor]) => {
    assert.match(coluna, NOME);
    return `${coluna} = ${por(valor)}`;
  });
  const filtros = [...url.searchParams]
    .filter(([nome]) => !DO_PEDIDO.includes(nome))
    .map(([coluna, filtro]) => {
      assert.match(coluna, NOME);
      const [, operador, valor] = filtro.match(/^(\w+)\.(.*)$/);
      if (operador === "is" && valor === "null") return `${coluna} is null`;
      if (operador === "in") {
        return `${coluna} in (${valor.slice(1, -1).split(",").map(por).join(", ")})`;
      }
      assert.ok(COMPARACOES[operador], `filtro ${filtro}`);
      return `${coluna} ${COMPARACOES[operador]} ${por(valor)}`;
    });
  const onde = filtros.length > 0 ? ` where ${filtros.join(" and ")}` : "";
  // A API não apaga nem muda uma tabela inteira de uma vez.
  assert.ok(LEITURAS.includes(metodo) || onde, `${metodo} sem filtro`);

  const alvo = `${SCHEMA}.${tabela}`;
  if (metodo === "HEAD") {
    const { rows } = await tx.query(`select count(*)::int as n from ${alvo}${onde}`, parametros);
    const total = preferencia?.includes("count=exact") ? rows[0].n : "*";
    return { status: 200, cabecalhos: { "content-range": `*/${total}` } };
  }
  const ordem = (url.searchParams.get("order") ?? "")
    .split(",")
    .filter(Boolean)
    .map((coluna) => {
      const [nome, sentido = "asc"] = coluna.split(".");
      assert.match(nome, NOME);
      return `${nome} ${sentido === "desc" ? "desc" : "asc"}`;
    });
  const emOrdem = ordem.length > 0 ? ` order by ${ordem.join(", ")}` : "";
  const comando = {
    GET: `select ${colunas} from ${alvo}${onde}${emOrdem}`,
    PATCH: `update ${alvo} set ${mudancas.join(", ")}${onde} returning ${colunas}`,
    DELETE: `delete from ${alvo}${onde} returning ${colunas}`,
  }[metodo];
  const { rows } = await tx.query(comando, parametros);
  return metodo === "GET" ? paginar(rows, url, preferencia) : { status: 200, corpo: rows };
}

/** O `fetch` de quem está com uma chave, sem rede no meio. */
export function criarFetch(api, chave) {
  return async (alvo, { method = "GET", headers, body } = {}) => {
    const cabecalhos = new Headers(headers);
    if (chave) cabecalhos.set("authorization", `Bearer ${chave}`);
    const {
      status,
      corpo,
      cabecalhos: saida,
    } = await api.atender({
      metodo: method,
      url: new URL(alvo),
      cabecalhos,
      corpo: body ? JSON.parse(body) : undefined,
    });
    return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
      status,
      headers: saida,
    });
  };
}
