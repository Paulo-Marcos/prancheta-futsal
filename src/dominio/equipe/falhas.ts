/** Os códigos que o banco manda para a tela explicar. A lista é a de supabase/README.md. */
export const CODIGOS_DO_BANCO = [
  "convite_invalido",
  "convite_revogado",
  "convite_vencido",
  "convite_acima_do_limite",
  "equipe_cheia",
  "limite_atingido",
  "transfira_a_posse",
  "pessoa_fora_da_equipe",
  "sem_permissao",
  "mudou_no_servidor",
  "tatica_usada_em_treino",
  "documento_invalido",
] as const;

export type Falha =
  | (typeof CODIGOS_DO_BANCO)[number]
  /** Não houve resposta: sem sinal, ou a rede não respondeu a tempo. */
  | "sem_internet"
  /** A sessão acabou ou foi encerrada em outro lugar. */
  | "entre_de_novo"
  /** Outra pessoa entrou neste aparelho depois que a tela abriu. O pedido não saiu. */
  | "outra_conta"
  /**
   * O código que fala com a equipe não chegou, com o site no ar. Pode ter saído uma versão nova, sem ele, e
   * aí falta abrir de novo; ou ele só falhou desta vez. Daqui não se sabe qual.
   */
  | "app_mudou"
  /** O pedido foi aceito e não mudou nada: alguém mexeu na equipe antes. */
  | "nada_mudou"
  /** Erro do app ou do servidor, que a pessoa não resolve. */
  | "defeito";

/** O que uma ida ao servidor devolve: o valor, ou por que não deu. Nunca falha de outro jeito. */
export type Resposta<T> = { valor: T } | { falha: Falha };
