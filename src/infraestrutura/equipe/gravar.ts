import { ehIgual, prepararTatica, prepararTreino } from "@/dominio/equipe/documento";
import { copiarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { manterCancelamento, type Treino } from "@/dominio/treino/treino";
import { pode } from "@/dominio/equipe/papeis";
import { sortearId } from "../aparelho/registros";
import { atualizarDeNovo, contarGravacao } from "./atualizar";
import { guardarCopia, lerCopia, separarTreinos, type Copia, type Linha } from "./copia";
import { pedirComo } from "./pedir";
import { lerMinhas } from "./minhas";
import {
  apagarRascunho,
  apagarRascunhoSeFor,
  guardarRascunho,
  lerRascunho,
  type Alvo,
  type DeQuem,
  type Rascunho,
} from "./rascunhos";
import { NaoSubiu, type Motivo } from "./recusa";
import { guardarNoCelular, nomearRascunho } from "./resgate";

/**
 * Grava na equipe o que a pessoa mandou salvar: primeiro o rascunho no aparelho, depois o servidor. O
 * rascunho só sai quando ele confirma. Falha com `NaoSubiu`, ou como o aparelho quando nem o rascunho
 * coube e o servidor também não recebeu. Devolve a revisão nova, de onde a próxima mudança parte.
 */
export async function gravarNaEquipe(deQuem: DeQuem, rascunho: Rascunho): Promise<string> {
  const { tipo, registro } = rascunho;
  const alvo = { ...deQuem, tipo, id: registro.id };
  let semRascunho: unknown = null;
  const guardou = await guardarRascunho(deQuem, rascunho).catch((falha: unknown) => {
    semRascunho = falha;
    return false;
  });
  try {
    return await enviar(alvo, rascunho);
  } catch (falha) {
    // Dizer "está guardada neste celular" seria mentira.
    if (!guardou) throw semRascunho ?? new NaoSubiu("defeito");
    throw falha;
  }
}

/** Manda o que ficou guardado. O que já não está pendente não precisa de mais nada. */
export async function enviarRascunho(alvo: Alvo): Promise<void> {
  const rascunho = await lerRascunho(alvo);
  if (rascunho) await enviar(alvo, rascunho);
}

async function enviar(alvo: Alvo, rascunho: Rascunho): Promise<string> {
  const { equipeId, pessoaId } = alvo;
  const documento = preparar(rascunho);
  const gravada = await pedirComo(pessoaId, (conteudo) =>
    documento.tipo === "tatica"
      ? conteudo.gravarTatica(equipeId, documento.registro, rascunho.revisao)
      : conteudo.gravarTreino(equipeId, documento.registro, rascunho.revisao),
  );
  if ("falha" in gravada) {
    throw await explicar(alvo, rascunho, gravada.falha);
  }
  await porNaCopia(alvo, documento.registro, gravada.valor);
  await apagarRascunhoSeFor(alvo, rascunho);
  return gravada.valor;
}

const preparar = (rascunho: Rascunho) =>
  rascunho.tipo === "tatica"
    ? { tipo: rascunho.tipo, registro: prepararTatica(rascunho.registro) }
    : { tipo: rascunho.tipo, registro: prepararTreino(rascunho.registro) };

/** Vai ver o que há lá agora: quem mudou, se alguém apagou, ou se a pessoa mudou de papel. */
async function explicar(alvo: Alvo, dela: Rascunho, falha: Motivo): Promise<NaoSubiu> {
  const rascunho = { ...alvo, nome: nomearRascunho(dela) };
  const soOMotivo = new NaoSubiu(falha, { rascunho });
  if (falha !== "mudou_no_servidor" && falha !== "sem_permissao") return soOMotivo;
  const antes = await acharLinha(alvo);
  const semVer = await atualizarDeNovo(alvo.equipeId, alvo.pessoaId);
  if (semVer !== null) {
    return semVer === "outra_conta" ? new NaoSubiu(semVer, { rascunho }) : soOMotivo;
  }
  const equipe = (await lerMinhas())?.equipes.find(({ id }) => id === alvo.equipeId);
  if (falha === "sem_permissao") {
    const semPapel = !equipe ? "saiu" : pode(equipe.meuPapel, "editarConteudo") ? null : "mudou";
    return new NaoSubiu(falha, { rascunho, semPapel });
  }
  const linha = await acharLinha(alvo);
  if (!linha) return new NaoSubiu("apagada", { rascunho });
  const quem = equipe?.membros.find(({ pessoaId }) => pessoaId === linha.mudouPor)?.nome;
  const la = lerTreinoDe(linha);
  const cancelado = dela.tipo === "treino" && !dela.registro.cancelado && Boolean(la?.cancelado);
  // Só se sabe com o treino de que ela partiu: a cópia pode já ser de outra mudança.
  const partiu = antes?.revisao === dela.revisao ? lerTreinoDe(antes!) : undefined;
  const soCancelou = cancelado && partiu !== undefined && ehIgual({ ...partiu, cancelado }, la!);
  return new NaoSubiu(falha, {
    rascunho,
    quem,
    quando: linha.mudouEm,
    foiEla: linha.mudouPor === alvo.pessoaId,
    cancelado,
    soCancelou,
  });
}

const lerTreinoDe = (linha: Linha): Treino | undefined => separarTreinos([linha]).bons[0];

/** Escolha da pessoa: vale a dela, por cima da que está lá agora. */
export async function trocarPelaMinha(alvo: Alvo): Promise<void> {
  const rascunho = await lerRascunho(alvo);
  if (!rascunho) return;
  const deQuem = { rascunho: { ...alvo, nome: nomearRascunho(rascunho) } };
  const falha = await atualizarDeNovo(alvo.equipeId, alvo.pessoaId);
  if (falha !== null) throw new NaoSubiu(falha, deQuem);
  const linha = await acharLinha(alvo);
  if (!linha) throw new NaoSubiu("apagada", deQuem);
  const agora = { revisao: linha.revisao, pronto: true };
  if (rascunho.tipo === "tatica")
    return void (await gravarNaEquipe(alvo, { ...rascunho, ...agora }));
  // Trocar o que ele diz não cancela nem reativa: isso é como está lá.
  const la = lerTreinoDe(linha);
  const registro = la ? manterCancelamento(rascunho.registro, la) : rascunho.registro;
  await gravarNaEquipe(alvo, { ...rascunho, ...agora, registro });
}

/**
 * A que está na equipe fica como está, e a da pessoa vira outra tática. Devolve o alvo da cópia, que já
 * está guardada no aparelho; quem chama a envia. Só depois a original deixa de ser rascunho.
 */
export async function virarCopia(alvo: Alvo): Promise<Alvo> {
  const rascunho = await lerRascunho(alvo);
  if (rascunho?.tipo !== "tatica") return alvo;
  const registro = copiarTatica(rascunho.registro, { id: sortearId(), nome: "" });
  const guardou = await guardarRascunho(alvo, {
    tipo: "tatica",
    registro,
    revisao: null,
    pronto: true,
  });
  if (!guardou) throw new NaoSubiu("defeito");
  await apagarRascunho(alvo);
  return { ...alvo, id: registro.id };
}

/** Tira da equipe e põe em "Só neste celular". Diz se guardou, e falha quando falta espaço. */
export async function passarParaOCelular(alvo: Alvo): Promise<boolean> {
  const rascunho = await lerRascunho(alvo);
  // Quem saiu da equipe enquanto a janela estava aberta já tem o seu lá.
  if (!rascunho) return true;
  if (!(await guardarNoCelular(rascunho))) return false;
  await apagarRascunho(alvo);
  return true;
}

export async function arquivarNaEquipe(
  deQuem: DeQuem,
  taticaId: string,
  arquivada: boolean,
): Promise<void> {
  const { equipeId, pessoaId } = deQuem;
  const feito = await pedirComo(pessoaId, (conteudo) =>
    conteudo.arquivar(equipeId, taticaId, arquivada),
  );
  if ("falha" in feito) throw new NaoSubiu(feito.falha);
  await mudarCopia(deQuem, (copia) => ({
    ...copia,
    taticas: copia.taticas.map((linha) =>
      linha.id === taticaId ? { ...linha, arquivada } : linha,
    ),
  }));
}

export async function apagarDaEquipe(
  deQuem: DeQuem,
  taticaId: string,
): Promise<"apagou" | "em treino"> {
  const { equipeId, pessoaId } = deQuem;
  const linha = await acharLinhaDaTela({ ...deQuem, tipo: "tatica", id: taticaId });
  if (!linha) return "apagou";
  const feito = await pedirComo(pessoaId, (conteudo) =>
    conteudo.apagarTatica(equipeId, taticaId, linha.revisao),
  );
  if ("falha" in feito) {
    if (feito.falha === "tatica_usada_em_treino") return "em treino";
    // Ela pede de novo sabendo o que está apagando.
    if (feito.falha === "mudou_no_servidor") await atualizarDeNovo(equipeId);
    throw new NaoSubiu(feito.falha);
  }
  await mudarCopia(deQuem, (copia) => ({
    ...copia,
    taticas: copia.taticas.filter(({ id }) => id !== taticaId),
  }));
  return "apagou";
}

/**
 * Muda um ponto do treino em cima do que está lá, como cancelar. Se alguém mexeu no resto nesse meio-
 * tempo, aplica a mesma mudança ao novo.
 */
export async function mudarTreinoNaEquipe(
  deQuem: DeQuem,
  treinoId: string,
  mudar: (treino: Treino) => Treino,
): Promise<void> {
  const { equipeId, pessoaId } = deQuem;
  const alvo: Alvo = { ...deQuem, tipo: "treino", id: treinoId };
  for (let tentativa = 1; ; tentativa++) {
    const linha = await acharLinhaDaTela(alvo);
    const treino = linha && lerTreinoDe(linha);
    if (!linha || !treino) throw new NaoSubiu("apagada");
    const mudado = prepararTreino(mudar(treino));
    const gravada = await pedirComo(pessoaId, (conteudo) =>
      conteudo.gravarTreino(equipeId, mudado, linha.revisao),
    );
    if ("valor" in gravada) return porNaCopia(alvo, mudado, gravada.valor);
    if (gravada.falha !== "mudou_no_servidor" || tentativa === 2) throw new NaoSubiu(gravada.falha);
    const falha = await atualizarDeNovo(equipeId, pessoaId);
    if (falha !== null) throw new NaoSubiu(falha);
  }
}

/** Manda algo novo que tem de onde refazer, sem rascunho: a cópia de um treino, ou o que veio num link. */
export async function criarNaEquipe(deQuem: DeQuem, novo: Tatica | Treino): Promise<void> {
  const { equipeId, pessoaId } = deQuem;
  const ehTreino = "roteiro" in novo;
  const registro = ehTreino ? prepararTreino(novo) : prepararTatica(novo);
  const alvo: Alvo = { ...deQuem, tipo: ehTreino ? "treino" : "tatica", id: novo.id };
  const gravada = await pedirComo(pessoaId, (conteudo) =>
    ehTreino
      ? conteudo.gravarTreino(equipeId, registro as Treino, null)
      : conteudo.gravarTatica(equipeId, registro as Tatica, null),
  );
  if ("falha" in gravada) throw new NaoSubiu(gravada.falha);
  await porNaCopia(alvo, registro, gravada.valor);
}

async function acharLinha(alvo: Alvo): Promise<Linha | undefined> {
  const { tipo, id } = alvo;
  const copia = await lerCopia(alvo);
  const linhas: readonly Linha[] = (tipo === "tatica" ? copia?.taticas : copia?.treinos) ?? [];
  return linhas.find((linha) => linha.id === id);
}

/** Se outra pessoa entrou, a cópia de quem a tela mostra já saiu daqui: não é que apagaram. */
async function acharLinhaDaTela(alvo: Alvo): Promise<Linha | undefined> {
  const linha = await acharLinha(alvo);
  const dentro = linha ? alvo.pessoaId : (await lerMinhas())?.pessoaId;
  if (dentro !== undefined && dentro !== alvo.pessoaId) throw new NaoSubiu("outra_conta");
  return linha;
}

/** A tela já mostra o que o servidor confirmou, sem esperar a próxima leitura. */
async function porNaCopia(alvo: Alvo, documento: Tatica | Treino, revisao: string): Promise<void> {
  const { pessoaId, tipo, id } = alvo;
  const linha: Linha = {
    id,
    documento,
    revisao,
    mudouEm: new Date().toISOString(),
    mudouPor: pessoaId,
  };
  await mudarCopia(alvo, (copia) =>
    tipo === "tatica"
      ? {
          ...copia,
          taticas: trocarLinha(copia.taticas, {
            ...linha,
            arquivada: copia.taticas.find((esta) => esta.id === id)?.arquivada ?? false,
          }),
        }
      : { ...copia, treinos: trocarLinha(copia.treinos, linha) },
  );
}

/** A nova entra na ordem do id, do mais novo ao mais antigo, como o banco devolve. */
function trocarLinha<L extends Linha>(linhas: readonly L[], nova: L): L[] {
  if (linhas.some(({ id }) => id === nova.id)) {
    return linhas.map((linha) => (linha.id === nova.id ? nova : linha));
  }
  return [...linhas, nova].sort((a, b) => (a.id < b.id ? 1 : -1));
}

async function mudarCopia(deQuem: DeQuem, mudar: (copia: Copia) => Copia): Promise<void> {
  contarGravacao();
  const copia = await lerCopia(deQuem);
  if (copia) await guardarCopia(deQuem, mudar(copia));
}
