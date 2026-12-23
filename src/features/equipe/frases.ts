import type { OQueTem } from "@/dominio/equipe/exclusao";
import type { Falha } from "@/dominio/equipe/falhas";

export type Frase = { titulo: string; texto: string };

const PEDIR_OUTRO = "Peça um link novo a alguém da equipe.";
/** Vencido e cancelado se resolvem do mesmo jeito, e a tela é uma só. */
const NAO_VALE_MAIS: Frase = {
  titulo: "Este convite não vale mais",
  texto: `Ele venceu ou foi cancelado. ${PEDIR_OUTRO}`,
};

/** O que dizer de cada falha: o que houve e o que a pessoa pode fazer. */
export const FRASES: Record<Falha, Frase> = {
  convite_invalido: {
    titulo: "Este convite não abriu",
    texto: `O link pode ter chegado cortado, ou a equipe não existe mais. ${PEDIR_OUTRO}`,
  },
  convite_revogado: NAO_VALE_MAIS,
  convite_vencido: NAO_VALE_MAIS,
  convite_acima_do_limite: {
    titulo: "O link não foi criado",
    texto: "A data deste celular parece errada. Acerte o dia e a hora e tente de novo.",
  },
  equipe_cheia: {
    titulo: "A equipe está cheia",
    texto: "Ela já tem 50 pessoas. Avise quem mandou o link.",
  },
  limite_atingido: {
    titulo: "Você já tem 10 equipes",
    texto: "É o máximo para um técnico. Para criar outra, passe a posse de uma delas ou a exclua.",
  },
  transfira_a_posse: {
    titulo: "Antes, passe a posse",
    texto: "Toda equipe precisa de um técnico. Escolha em “Quem está aqui” quem fica no seu lugar.",
  },
  pessoa_fora_da_equipe: {
    titulo: "Essa pessoa não está mais aqui",
    texto: "Ela saiu ou foi removida da equipe.",
  },
  sem_permissao: {
    titulo: "Você não pode mais fazer isso",
    texto: "O seu papel na equipe mudou. Fale com o técnico.",
  },
  mudou_no_servidor: {
    titulo: "Alguém mudou antes de você",
    texto: "Veja como ficou antes de mudar de novo.",
  },
  tatica_usada_em_treino: {
    titulo: "Esta tática está num treino",
    texto: "Dá para arquivar, mas não para apagar.",
  },
  documento_invalido: {
    titulo: "A equipe não aceitou",
    texto: "O problema é nosso, não seu. Tente de novo daqui a pouco.",
  },
  sem_internet: {
    titulo: "Sem internet",
    texto: "Não deu para falar com a equipe. Confira o sinal e tente de novo.",
  },
  entre_de_novo: {
    titulo: "Entre de novo",
    texto: "Sua entrada neste celular não vale mais. O que é só seu continua aqui.",
  },
  outra_conta: {
    titulo: "Outra pessoa entrou neste celular",
    texto: "Nada foi feito em nome dela. Feche o app e abra de novo.",
  },
  app_mudou: {
    titulo: "Faltou baixar uma parte do app",
    texto: "Tente de novo. Se continuar assim, feche o app e abra outra vez.",
  },
  nada_mudou: {
    titulo: "Nada mudou",
    texto: "Alguém mexeu na equipe antes de você. Confira como ela está agora.",
  },
  defeito: {
    titulo: "Não deu certo",
    texto: "O problema é nosso, não seu. Tente de novo daqui a pouco.",
  },
};

/** Ao entrar, o que falhou foi a volta do Google, e tentar de novo é o mesmo botão. */
export const fraseDaEntrada = (falha: Falha): Frase =>
  falha === "defeito"
    ? { titulo: "Não deu para entrar", texto: "Toque em Entrar com o Google e tente de novo." }
    : FRASES[falha];

/** Ao criar um link, "vencido" quer dizer que o relógio do celular está atrasado. */
export const fraseDoLink = (falha: Falha): Frase =>
  FRASES[falha === "convite_vencido" ? "convite_acima_do_limite" : falha];

/** Ao passar a posse, quem está no limite é quem a receberia. */
export const fraseDaPosse = (falha: Falha): Frase =>
  falha === "limite_atingido"
    ? {
        titulo: "Essa pessoa já tem 10 equipes",
        texto: "É o máximo para um técnico. Escolha outra pessoa para ficar no seu lugar.",
      }
    : FRASES[falha];

/** Quando a tela toda depende do que não chegou: lembra o que continua servindo. */
export const fraseDaAbertura = (falha: Falha): Frase =>
  falha === "sem_internet"
    ? {
        titulo: FRASES.sem_internet.titulo,
        texto: "Não deu para abrir a equipe. Suas táticas continuam em Táticas.",
      }
    : FRASES[falha];

/** O que se apaga com a equipe. Sem a contagem, fala sem números; com zero, não promete o que não há. */
export function dizerOQueSeApaga(tem: OQueTem | null, sozinho: boolean): string {
  const semVolta = "Não dá para desfazer.";
  if (!tem) {
    const paraQuem = sozinho ? "" : " para todo mundo";
    return `As táticas e os treinos da equipe são apagados${paraQuem}. ${semVolta}`;
  }
  const { taticas, treinos, pessoas } = tem;
  const paraQuem = sozinho ? "" : ` para as ${pessoas} pessoas`;
  if (taticas + treinos === 0) {
    return `A equipe ainda não tem táticas nem treinos. Ela é apagada${paraQuem}. ${semVolta}`;
  }
  const partes = [
    taticas > 0 && (taticas === 1 ? "a tática" : `as ${taticas} táticas`),
    treinos > 0 && (treinos === 1 ? "o treino" : `os ${treinos} treinos`),
  ].filter((parte) => parte !== false);
  const apagado = treinos === 0 ? "apagada" : "apagado";
  const verbo = taticas + treinos === 1 ? `é ${apagado}` : `são ${apagado}s`;
  const oQue = partes.join(" e ");
  return `${oQue.charAt(0).toUpperCase()}${oQue.slice(1)} da equipe ${verbo}${paraQuem}. ${semVolta}`;
}
