import Head from "expo-router/head";
import { useSharedValue } from "react-native-reanimated";
import { useMedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { SobDemanda } from "@/features/equipe/SobDemanda";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";

/** Abre o convite que veio no endereço, depois de `#`. */
export default function RotaDoConvite() {
  if (!EQUIPE_LIGADA) return <TelaNaoEncontrada />;
  return (
    <>
      <Head>
        <title>Convite | Prancheta</title>
        {/* O código do convite não vai no endereço de origem de nenhum pedido. */}
        <meta name="referrer" content="origin" />
      </Head>
      <SobDemanda>{({ TelaDeConvite }) => <TelaDeConvite capa={<Capa />} />}</SobDemanda>
    </>
  );
}

const PASSO = 2;
const { desenho } = (
  TATICAS_DE_EXEMPLO.find(({ id }) => id === "lateral-com-paralela") ?? TATICAS_DE_EXEMPLO[0]!
).variantes[0];

/** Uma tática de exemplo parada: mostra do que é o app a quem nunca o viu. */
function Capa() {
  const medida = useMedidaDaQuadra();
  const tempo = useSharedValue(PASSO);
  return (
    <Quadra
      medida={medida}
      desenho={desenho}
      passo={PASSO}
      tempo={tempo}
      voce="E"
      rotulo="Uma tática na quadra"
    />
  );
}
