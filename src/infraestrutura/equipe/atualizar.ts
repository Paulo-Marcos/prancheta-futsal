import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import type { Conta, Equipe } from "@/dominio/equipe/equipe";
import { guardarCopia, lerCopia, type Copia, type Linha } from "./copia";
import { esquecerEstudo, lerEstudosPendentes } from "./estudos";
import { lerDonoDaSessao } from "./lembrado";
import { pedirAoServidor } from "./pedir";
import { encerrarSemPerder, guardarMinhas } from "./lugar";
import { lerMinhas } from "./minhas";
import type { Servidor } from "./servidor";

/** Como foi a última ida ao servidor, por equipe. Sem nada, ainda não houve nesta abertura do app. */
const ultima = new Map<string, Falha | null>();
export const falhaDaUltima = (equipeId: string): Falha | null | undefined => ultima.get(equipeId);

/** Uma leitura por vez de cada equipe: a tela do treino lê táticas e treinos, e pede as duas. */
const emVoo = new Map<string, Promise<boolean>>();
/** Sobe a cada gravação deste app. A leitura que começou antes dela traria de volta o que já mudou. */
let gravacoes = 0;
export function contarGravacao(): void {
  gravacoes++;
  trazidaEm.clear();
}

/** Ir da lista para a tática e voltar não busca a equipe três vezes. */
const FRESCA_EM_MS = 10_000;
const trazidaEm = new Map<string, number>();

/** Traz a equipe do servidor para a cópia. Diz se há algo novo a mostrar. Nunca falha. */
export function atualizar(equipeId: string): Promise<boolean> {
  if (Date.now() - (trazidaEm.get(equipeId) ?? -Infinity) < FRESCA_EM_MS) {
    return Promise.resolve(false);
  }
  const andando = emVoo.get(equipeId);
  if (andando) return andando;
  const ida = trazer(equipeId).finally(() => emVoo.delete(equipeId));
  emVoo.set(equipeId, ida);
  return ida;
}

/**
 * Depois de uma recusa: a leitura em andamento pode ser de antes dela. Para quem vai decidir por
 * `pessoaId` com o que veio, a leitura de outra pessoa que entrou não serve.
 */
export async function atualizarDeNovo(equipeId: string, pessoaId?: string): Promise<Falha | null> {
  contarGravacao();
  await atualizar(equipeId);
  const falha = ultima.get(equipeId) ?? null;
  if (falha !== null || pessoaId === undefined) return falha;
  return (await lerMinhas())?.pessoaId === pessoaId ? null : "outra_conta";
}

async function trazer(equipeId: string): Promise<boolean> {
  const antes = gravacoes;
  const falhaDeAntes = ultima.get(equipeId);
  const lido = await pedirAoServidor((servidor) => lerDoServidor(servidor, equipeId)).catch(
    () => ({ falha: "defeito" }) as const,
  );
  if (gravacoes !== antes) return trazer(equipeId);
  const falha = "falha" in lido ? lido.falha : null;
  ultima.set(equipeId, falha);
  if ("falha" in lido) return falha === "entre_de_novo" || falha !== falhaDeAntes;

  trazidaEm.set(equipeId, Date.now());
  const { conta, equipes, copia } = lido.valor;
  const mudouGente = await guardarSeMudou(conta, equipes);
  // Quem não está mais na equipe não guarda nada dela.
  if (!equipes.some(({ id }) => id === equipeId)) return true;
  const deQuem = { equipeId, pessoaId: conta.pessoaId };
  const mudouCopia = await guardarCopia(deQuem, manterIguais(await lerCopia(deQuem), copia));
  return mudouGente || mudouCopia || falhaDeAntes !== null;
}

type Lido = { conta: Conta; equipes: Equipe[]; copia: Copia };

/** Quantas trocas de conta em outra aba uma leitura acompanha antes de desistir. */
const TROCAS = 3;

async function lerDoServidor(
  servidor: Servidor,
  equipeId: string,
  trocas = 0,
): Promise<Resposta<Lido>> {
  if (trocas > TROCAS) return { falha: "defeito" };
  const conta = await servidor.lerConta();
  if ("falha" in conta) return conta;
  const cair = async (dono: string): Promise<Resposta<Lido>> =>
    (await encerrarSemPerder(() => servidor.encerrarSessao(dono)))
      ? { falha: "entre_de_novo" }
      : // Outra aba trocou de conta enquanto o banco respondia: vale a que ficou.
        lerDoServidor(servidor, equipeId, trocas + 1);
  if (conta.valor === null) return cair((await lerMinhas())?.pessoaId ?? "");
  const { pessoaId } = conta.valor;
  await subirEstudos(servidor, equipeId, pessoaId);
  const [equipes, copia] = await Promise.all([
    servidor.equipes.ler(pessoaId),
    servidor.conteudoDe(pessoaId).ler(equipeId),
  ]);
  const falha = "falha" in equipes ? equipes.falha : "falha" in copia ? copia.falha : null;
  if (falha === "entre_de_novo") return cair(pessoaId);
  const dentro = await lerDonoDaSessao();
  // Metade da resposta seria de uma conta e metade da outra.
  if (falha === "outra_conta" || (dentro !== null && dentro !== pessoaId)) {
    return lerDoServidor(servidor, equipeId, trocas + 1);
  }
  if ("falha" in equipes) return equipes;
  if ("falha" in copia) return copia;
  return { valor: { conta: conta.valor, equipes: equipes.valor, copia: copia.valor } };
}

/** O que não subir continua pendente, e não impede de ler. */
async function subirEstudos(servidor: Servidor, equipeId: string, pessoaId: string) {
  const deQuem = { equipeId, pessoaId };
  for (const [taticaId, marcado] of await lerEstudosPendentes(deQuem)) {
    const estudo = { taticaId, pessoaId };
    const subiu = await servidor.conteudoDe(pessoaId).marcarEstudo(equipeId, estudo, marcado);
    if ("falha" in subiu) return;
    await esquecerEstudo(deQuem, taticaId, marcado);
  }
}

async function guardarSeMudou({ pessoaId }: Conta, equipes: Equipe[]): Promise<boolean> {
  const minhas = { pessoaId, equipes };
  if (JSON.stringify(await lerMinhas()) === JSON.stringify(minhas)) return false;
  await guardarMinhas(minhas);
  return true;
}

/**
 * Mesma revisão, mesmo documento: fica o que já estava. O banco devolve os campos em outra ordem, e a
 * tela aberta recomeçaria por nada.
 */
function manterIguais(antes: Copia | null, agora: Copia): Copia {
  if (antes === null) return agora;
  return {
    ...agora,
    taticas: manterDocumentos(antes.taticas, agora.taticas),
    treinos: manterDocumentos(antes.treinos, agora.treinos),
  };
}

function manterDocumentos<L extends Linha>(antes: readonly L[], agora: readonly L[]): L[] {
  const deAntes = new Map(antes.map((linha) => [linha.revisao, linha.documento]));
  return agora.map((linha) => ({
    ...linha,
    documento: deAntes.get(linha.revisao) ?? linha.documento,
  }));
}
