import Svg, { Path } from "react-native-svg";

export const TRACOS = {
  volta: "M15 5l-7 7 7 7",
  mais: "M12 5v14M5 12h14",
  reproduzir: "M8 5.5v13l10.5-6.5z",
  parar:
    "M7.95 6.7h8.1a1.25 1.25 0 0 1 1.25 1.25v8.1a1.25 1.25 0 0 1-1.25 1.25h-8.1a1.25 1.25 0 0 1-1.25-1.25v-8.1a1.25 1.25 0 0 1 1.25-1.25z",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L20.5 20.5",
  certo: "M5 12.5l4.5 4.5L19 7.5",
  errado: "M7 7l10 10M17 7L7 17",
  elo: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  compartilhar: "M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8",
  quadra: "M4 4h16v16H4zM8 4a4 4 0 0 0 8 0",
  baixar: "M12 4v11M8 11.5l4 4 4-4M5 19.5h14",
  fechar: "M6 6l12 12M18 6L6 18",
  pontos: "M12 5.5v.01M12 12v.01M12 18.5v.01",
  abre: "M6 9l6 6 6-6",
  desfazer: "M8 5L4 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3",
  bola: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 8.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9z",
  curva: "M4 19C6 8 14 5 20 5M15 3l5 2-3 4.5",
  bloqueio: "M5 12h14M12 5v3M12 16v3",
  ramo: "M6 20V4M6 14c0-5 12-3 12-9M15 7l3-3 3 3",
  arquivar: "M4 5h16v4H4zM5.5 9v10h13V9M10 13h4",
  desarquivar: "M4 5h16v4H4zM5.5 9v10h13V9M12 17v-5M9.5 14l2.5-2.5 2.5 2.5",
  lixeira: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
  copiar: "M8 8h12v12H8zM16 8V4H4v12h4",
  linhas: "M4 7h16M4 12h16M4 17h10",
  lapis: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  avanca: "M9 5l7 7-7 7",
  menos: "M5 12h14",
  subir: "M12 19V5M6 11l6-6 6 6",
  descer: "M12 5v14M6 13l6 6 6-6",
  alca: "M5 9h14M5 15h14",
  calendario: "M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8",
  relogio: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2",
  lugar:
    "M12 21c4.5-5 7-8.3 7-11.5a7 7 0 0 0-14 0C5 12.7 7.5 16 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  filtro:
    "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0",
  alerta: "M12 4l9 16H3zM12 10v4M12 17v.01",
  gente:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.4-3.6 3-6 6.5-6s6.1 2.4 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3.2 2.8 3.5 5.5",
  pessoa: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.5-4 3.5-6.5 7.5-6.5s7 2.5 7.5 6.5",
  video: "M4 6h11v12H4zM15 10.5l5.5-3v9l-5.5-3",
  fora: "M9 5H5v14h14v-4M13 5h6v6M19 5l-8.5 8.5",
  semSinal: "M3 9a14 14 0 0 1 18 0M6.5 13a9 9 0 0 1 11 0M12 18v.01M4 4l16 16",
} as const;
export type NomeDeIcone = keyof typeof TRACOS;
const CHEIOS: readonly NomeDeIcone[] = ["reproduzir", "parar"];

type Props = { nome: NomeDeIcone; cor: string; tamanho?: number; espessura?: number };

/** Sempre acompanha um rótulo, por isso o leitor de tela o ignora. */
export function Icone({ nome, cor, tamanho = 24, espessura = nome === "pontos" ? 3 : 2 }: Props) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      <Path
        d={TRACOS[nome]}
        fill={CHEIOS.includes(nome) ? cor : "none"}
        stroke={cor}
        strokeWidth={espessura}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
