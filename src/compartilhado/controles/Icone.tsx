import Svg, { Path } from "react-native-svg";

const TRACOS = {
  volta: "M15 5l-7 7 7 7",
  mais: "M12 5v14M5 12h14",
  reproduzir: "M8 5.5v13l10.5-6.5z",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L20.5 20.5",
  certo: "M5 12.5l4.5 4.5L19 7.5",
  errado: "M7 7l10 10M17 7L7 17",
  compartilhar: "M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8",
  quadra: "M4 4h16v16H4zM8 4a4 4 0 0 0 8 0",
  baixar: "M12 4v11M8 11.5l4 4 4-4M5 19.5h14",
  fechar: "M6 6l12 12M18 6L6 18",
  pontos: "M12 5.5v.01M12 12v.01M12 18.5v.01",
} as const;
export type NomeDeIcone = keyof typeof TRACOS;

type Props = { nome: NomeDeIcone; cor: string; tamanho?: number; espessura?: number };

/** Sempre acompanha um rótulo, por isso o leitor de tela o ignora. */
export function Icone({ nome, cor, tamanho = 24, espessura = nome === "pontos" ? 3 : 2 }: Props) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden>
      <Path
        d={TRACOS[nome]}
        fill={nome === "reproduzir" ? cor : "none"}
        stroke={cor}
        strokeWidth={espessura}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
