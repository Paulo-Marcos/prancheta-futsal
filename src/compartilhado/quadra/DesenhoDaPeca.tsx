import type { ReactNode } from "react";
import { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop, Text } from "react-native-svg";
import { ehAdversario, type Peca, type Posicao } from "@/dominio/jogada/jogada";
import { fontes } from "../tema/tema";
import { coresDaQuadra as cor } from "./cores";
import { useIdDeSvg } from "./useIdDeSvg";

const MARCA_DO_ADVERSARIO = "M-0.25 -0.25L0.25 0.25M0.25 -0.25L-0.25 0.25";

type Props = { peca: Peca; voce: Posicao | null };

/** Uma peça centrada na origem, em metros. Forma e tamanho também dizem de quem ela é. */
export function DesenhoDaPeca({ peca, voce }: Props) {
  if (peca === "GA") return <GoleiroAdversario />;
  if (peca === "G") return <NossoGoleiro />;
  if (ehAdversario(peca)) return <Adversario />;
  return peca === voce ? <Voce letra={peca} /> : <Nossa letra={peca} />;
}

function Nossa({ letra }: { letra: string }) {
  return (
    <ComGradiente luz={cor.nossaLuz} base={cor.nossa}>
      {(preenchimento) => (
        <>
          <Sombra raio={1} />
          <Circle r={1} fill={cor.linha} />
          <Circle r={0.86} fill={preenchimento} />
          <Letra tamanho={1.02} tinta={cor.linha}>
            {letra}
          </Letra>
        </>
      )}
    </ComGradiente>
  );
}

/** Quadrado, como o goleiro deles: a forma diz que é goleiro, e a cor, de quem. */
function NossoGoleiro() {
  return (
    <ComGradiente luz={cor.nossaLuz} base={cor.nossa}>
      {(preenchimento) => (
        <>
          <Sombra raio={1} />
          <Rect x={-1} y={-1} width={2} height={2} rx={0.55} fill={cor.linha} />
          <Rect x={-0.86} y={-0.86} width={1.72} height={1.72} rx={0.45} fill={preenchimento} />
          <Letra tamanho={1.02} tinta={cor.linha}>
            G
          </Letra>
        </>
      )}
    </ComGradiente>
  );
}

function Voce({ letra }: { letra: string }) {
  return (
    <ComGradiente luz={cor.voceLuz} base={cor.voce}>
      {(preenchimento) => (
        <>
          <Sombra raio={1.08} />
          <Circle r={1.36} fill="none" stroke={cor.voce} strokeWidth={0.13} />
          <Circle r={1.08} fill={cor.linha} />
          <Circle r={0.93} fill={preenchimento} />
          <Letra tamanho={1.12} tinta={cor.tinta}>
            {letra}
          </Letra>
        </>
      )}
    </ComGradiente>
  );
}

function Adversario() {
  return (
    <ComGradiente luz={cor.adversarioLuz} base={cor.adversario}>
      {(preenchimento) => (
        <>
          <Sombra raio={0.76} />
          <Circle r={0.76} fill={cor.adversarioBorda} />
          <Circle r={0.69} fill={preenchimento} />
          <Xis />
        </>
      )}
    </ComGradiente>
  );
}

function GoleiroAdversario() {
  return (
    <ComGradiente luz={cor.adversarioLuz} base={cor.adversario}>
      {(preenchimento) => (
        <>
          <Sombra raio={0.78} />
          <Rect
            x={-0.78}
            y={-0.78}
            width={1.56}
            height={1.56}
            rx={0.42}
            fill={cor.adversarioBorda}
          />
          <Rect x={-0.71} y={-0.71} width={1.42} height={1.42} rx={0.37} fill={preenchimento} />
          <Xis />
        </>
      )}
    </ComGradiente>
  );
}

type GradienteProps = {
  luz: string;
  base: string;
  children: (preenchimento: string) => ReactNode;
};

function ComGradiente({ luz, base, children }: GradienteProps) {
  const id = useIdDeSvg();
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="35%" cy="28%" r="85%">
          <Stop offset="0" stopColor={luz} />
          <Stop offset="1" stopColor={base} />
        </RadialGradient>
      </Defs>
      {children(`url(#${id})`)}
    </>
  );
}

function Sombra({ raio }: { raio: number }) {
  return <Ellipse cx={0.1} cy={0.26} rx={raio * 1.03} ry={raio} fill={cor.sombra} opacity={0.34} />;
}

function Xis() {
  return (
    <Path
      d={MARCA_DO_ADVERSARIO}
      stroke={cor.adversarioMarca}
      strokeWidth={0.17}
      strokeLinecap="round"
    />
  );
}

type LetraProps = { tamanho: number; tinta: string; children: string };

function Letra({ tamanho, tinta, children }: LetraProps) {
  return (
    <Text
      y={tamanho * 0.355}
      textAnchor="middle"
      fontSize={tamanho}
      fontFamily={fontes[800]}
      fill={tinta}
    >
      {children}
    </Text>
  );
}
