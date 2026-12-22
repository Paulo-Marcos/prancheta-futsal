import type { Falha } from "@/dominio/equipe/falhas";

type Frase = { titulo: string; texto: string };

const PEDIR_OUTRO = "Peça um link novo para quem mandou.";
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
    texto: "É o máximo para um Técnico. Para criar outra, passe a posse de uma delas.",
  },
  transfira_a_posse: {
    titulo: "Antes, passe a posse",
    texto: "Toda equipe precisa de um Técnico. Escolha em “Quem está aqui” quem fica no seu lugar.",
  },
  pessoa_fora_da_equipe: {
    titulo: "Essa pessoa não está mais aqui",
    texto: "Ela saiu ou foi removida da equipe.",
  },
  sem_permissao: {
    titulo: "Você não pode mais fazer isso",
    texto: "O seu papel na equipe mudou. Fale com o Técnico.",
  },
  mudou_no_servidor: {
    titulo: "Alguém mudou antes de você",
    texto: "Veja como ficou antes de mudar de novo.",
  },
  tatica_usada_em_treino: {
    titulo: "Esta tática está num treino",
    texto: "Dá para arquivar, mas não para apagar.",
  },
  sem_internet: {
    titulo: "Sem internet",
    texto: "Não deu para falar com a equipe. Confira o sinal e tente de novo.",
  },
  entre_de_novo: {
    titulo: "Entre de novo",
    texto: "Sua entrada neste celular não vale mais. O que é só seu continua aqui.",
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
