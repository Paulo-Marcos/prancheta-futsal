import { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from "react-native-svg";
import { coresDaQuadra as cor } from "./cores";
import { centimetros } from "./enquadramento";
import { useIdDeSvg } from "./useIdDeSvg";

const RAIO = 0.56;
const CINCO = [0, 1, 2, 3, 4].map((i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5);
const PENTAGONO = `M${CINCO.map((angulo) => noRaio(angulo, 0.19)).join("L")}Z`;
const GOMOS = CINCO.map(gomoDaBorda).join("");
const COSTURAS = CINCO.map((angulo) => `M${noRaio(angulo, 0.2)}L${noRaio(angulo, 0.36)}`).join("");

/** A única peça toda branca. O halo a separa de qualquer peça que esteja embaixo. */
export function DesenhoDaBola() {
  const id = useIdDeSvg();
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="36%" cy="30%" r="80%">
          <Stop offset="0" stopColor="#FFFFFF" />
          <Stop offset="0.6" stopColor="#F3F6FB" />
          <Stop offset="1" stopColor="#B9C6DA" />
        </RadialGradient>
      </Defs>
      <Circle r={0.86} fill={cor.linha} opacity={0.3} />
      <Ellipse cx={0.08} cy={0.22} rx={0.58} ry={0.56} fill={cor.sombra} opacity={0.45} />
      <Circle r={RAIO} fill={`url(#${id})`} />
      <Path d={PENTAGONO} fill={cor.tinta} />
      <Path d={GOMOS} fill={cor.tinta} />
      <Path d={COSTURAS} stroke={cor.tinta} strokeWidth={0.035} />
      <Circle r={RAIO} fill="none" stroke={cor.tinta} strokeWidth={0.07} />
    </>
  );
}

function noRaio(angulo: number, raio: number): string {
  return `${centimetros(raio * Math.cos(angulo))} ${centimetros(raio * Math.sin(angulo))}`;
}

function gomoDaBorda(angulo: number): string {
  const lado = (abertura: number, raio: number) => noRaio(angulo + abertura, raio);
  return `M${lado(0, 0.385)}L${lado(0.22, 0.455)}L${lado(0.25, 0.54)}A0.54 0.54 0 0 0 ${lado(-0.25, 0.54)}L${lado(-0.22, 0.455)}Z`;
}
