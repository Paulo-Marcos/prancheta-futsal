/** Valores de docs/design.md. Cor nova nasce no Claude Design, não aqui. */
export const cores = {
  fundo: "#F2F5FA",
  cartao: "#FFFFFF",
  tinta: "#0C1B33",
  suave: "#4E5D78",
  linha: "#D9E1EE",
  contorno: "#7F8FAB",
  apagado: "#C3CFE2",
  azul: "#1656C4",
  azulClaro: "#E3ECFB",
  /** Fundo do botão principal que ainda não dá para tocar. */
  azulApagado: "#E6EBF4",
  marinho: "#0D2C63",
  suaveNoMarinho: "#D5E1F7",
  /** Só para "você": sua peça, sua corrida, seu toque. */
  voce: "#FFC928",
  erro: "#B3261E",
  erroFundo: "#FCE9E6",
  ok: "#0B6B4F",
  okFundo: "#DFF3EB",
} as const;

export const fontes = {
  400: "Archivo_400Regular",
  500: "Archivo_500Medium",
  600: "Archivo_600SemiBold",
  700: "Archivo_700Bold",
  800: "Archivo_800ExtraBold",
} as const;
export type Peso = keyof typeof fontes;

export const raios = { campo: 14, botao: 14, cartao: 18, chip: 22 } as const;

export const alturas = { botao: 52, campo: 48, toque: 44 } as const;

/** Em volta do botão que o tutorial pede para tocar. */
export const DESTAQUE = { boxShadow: "0 0 0 5px rgba(22, 86, 196, 0.24)" } as const;

/** O desenho é de celular: em tela larga o app fica numa coluna, sem esticar a quadra. */
export const LARGURA_DA_COLUNA = 430;
