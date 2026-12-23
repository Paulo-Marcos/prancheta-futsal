import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { useLeitura } from "@/compartilhado/useLeitura";
import { cores } from "@/compartilhado/tema/tema";
import type { ConviteVisto } from "@/dominio/equipe/convite";
import { NOME_DO_PAPEL, PESSOAS_MAXIMAS, type Conta } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import { esquecerConvite } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { BotaoDoGoogle } from "./BotaoDoGoogle";
import { fraseDaEntrada, FRASES } from "./frases";
import { criarLeituraDoConvite } from "./lerConvite";
import { equipesNoBanco, pedirComo } from "./lerMinhaEquipe";
import { NaoAbriu } from "./NaoAbriu";
import { useChegada, type Chegada } from "./useChegada";
import { useEntrar } from "./useEntrar";
import { useEnvio, type Reler } from "./useEnvio";
import { useQueda } from "./useQueda";

/** `capa` é a quadra do alto: quem a monta é a rota. */
export function TelaDeConvite({ capa }: { capa: ReactNode }) {
  const chegada = useChegada();
  return <Convite key={chegada["#"]} chegada={chegada} capa={capa} />;
}

/** Sem volta: a tela de antes é a conversa de onde veio o link. */
async function irPara(rota: "/" | "/equipe") {
  await esquecerConvite();
  router.replace(rota);
}
const irParaTaticas = () => void irPara("/");

function Convite({ chegada, capa }: { chegada: Chegada; capa: ReactNode }) {
  const [buscar] = useState(() => criarLeituraDoConvite(chegada));
  const { leitura, reler } = useLeitura(buscar);
  const { caiu, relerDepoisDe } = useQueda(reler);

  if (typeof leitura === "string") {
    return (
      <Casca>
        {leitura === "lendo" ? (
          <Carregando texto="Abrindo o convite…" />
        ) : (
          <NaoAbriu falha="defeito" aoTentar={() => void reler()} />
        )}
      </Casca>
    );
  }
  if (leitura.estado === "nao vale") return <NaoVale falha={leitura.falha} />;
  if (leitura.estado === "nao abriu") {
    return (
      <Casca>
        <NaoAbriu falha={leitura.falha} aoTentar={() => void reler()} />
      </Casca>
    );
  }
  const { visto, conta, codigo } = leitura;
  if (conta) {
    return (
      <JaDentro
        key={conta.pessoaId}
        capa={capa}
        visto={visto}
        conta={conta}
        codigo={codigo}
        reler={relerDepoisDe(conta.pessoaId)}
      />
    );
  }
  const falha = leitura.falhaAoEntrar ?? (caiu ? "entre_de_novo" : null);
  return <AntesDeEntrar key={falha} capa={capa} visto={visto} falha={falha} />;
}

type PropsDeFora = { capa: ReactNode; visto: ConviteVisto; falha: Falha | null };

function AntesDeEntrar({ capa, visto, falha: falhaDaVolta }: PropsDeFora) {
  const { abrindo, falha, entrar } = useEntrar("/convite", falhaDaVolta);
  return (
    <Chamado
      capa={capa}
      visto={visto}
      // Na tela pequena só cabe um dos dois, e o que deu errado vem antes do convite a entrar.
      texto={
        falha ? null : "Veja as táticas, treine a sua posição e saiba o que vem no próximo treino."
      }
    >
      {falha && <Alerta {...fraseDaEntrada(falha)} />}
      <BotaoDoGoogle abrindo={abrindo} aoTocar={entrar} />
      <Botao tipo="secundario" aoTocar={irParaTaticas}>
        Só dar uma olhada no app
      </Botao>
      <Texto tamanho={14} cor={cores.suave} style={estilos.promessa}>
        Guardamos só seu nome, foto e e-mail.
      </Texto>
    </Chamado>
  );
}

type PropsDeDentro = {
  capa: ReactNode;
  visto: ConviteVisto;
  conta: Conta;
  codigo: string;
  reler: Reler;
};

function JaDentro({ capa, visto, conta, codigo, reler }: PropsDeDentro) {
  const { enviando, falha, enviar } = useEnvio(reler);
  if (falha === "equipe_cheia") return <Cheia equipe={visto.equipe} />;
  if (falha && NAO_VALE.includes(falha)) return <NaoVale falha={falha} />;

  const papel = NOME_DO_PAPEL[visto.papel].toLowerCase();
  const aceitar = () =>
    enviar(
      () => pedirComo(conta.pessoaId, () => equipesNoBanco.aceitarConvite(codigo)),
      async (equipeId) => {
        await (await buscarPacote()).mudarDeLugar(equipeId);
        await irPara("/equipe");
      },
    );
  return (
    <Chamado
      capa={capa}
      visto={visto}
      texto={`Você entra como ${papel}, com a conta ${conta.email}.`}
    >
      {falha && <Alerta {...FRASES[falha]} />}
      <Botao aoTocar={() => void aceitar()}>{enviando ? "Entrando…" : "Entrar na equipe"}</Botao>
      <Botao tipo="secundario" aoTocar={irParaTaticas}>
        Agora não
      </Botao>
    </Chamado>
  );
}

const NAO_VALE: readonly Falha[] = ["convite_invalido", "convite_revogado", "convite_vencido"];

type PropsDoChamado = {
  capa: ReactNode;
  visto: ConviteVisto;
  texto: string | null;
  children: ReactNode;
};

/** Quem chamou e para onde, com a quadra em cima e o que fazer no pé. */
function Chamado({ capa, visto: { convidou, equipe }, texto, children }: PropsDoChamado) {
  const margens = useSafeAreaInsets();
  return (
    <View style={estilos.tela}>
      <StatusBar style="light" />
      <Coluna style={{ paddingTop: margens.top }}>
        <ScrollView contentContainerStyle={estilos.rolagem} bounces={false}>
          <View style={estilos.capa}>{capa}</View>
          <View style={[estilos.painel, { paddingBottom: 16 + margens.bottom }]}>
            <Texto
              role="heading"
              aria-level={1}
              tamanho={26}
              peso={800}
              numberOfLines={4}
              style={estilos.titulo}
            >
              {convidou ? `${convidou} chamou você para ${equipe}` : `Chamaram você para ${equipe}`}
            </Texto>
            {texto && (
              <Texto tamanho={16} cor={cores.suave} style={estilos.texto}>
                {texto}
              </Texto>
            )}
            <View style={estilos.pe}>{children}</View>
          </View>
        </ScrollView>
      </Coluna>
    </View>
  );
}

function NaoVale({ falha }: { falha: Falha }) {
  return (
    <Casca>
      <Aviso icone="elo" {...FRASES[falha]} acao={PARA_TATICAS} />
    </Casca>
  );
}

function Cheia({ equipe }: { equipe: string }) {
  return (
    <Casca>
      <Aviso
        icone="gente"
        titulo={FRASES.equipe_cheia.titulo}
        texto={`${equipe} já tem ${PESSOAS_MAXIMAS} pessoas. Avise quem mandou o link.`}
        acao={PARA_TATICAS}
      />
    </Casca>
  );
}

const PARA_TATICAS = {
  nome: "Ir para Táticas",
  aoTocar: irParaTaticas,
  tipo: "secundario",
} as const;

function Casca({ children }: { children: ReactNode }) {
  return (
    <View style={estilos.clara}>
      <Coluna>
        <Topo titulo="Convite" />
        <View style={estilos.aviso}>{children}</View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.marinho },
  clara: { flex: 1, backgroundColor: cores.fundo },
  aviso: { paddingHorizontal: 20, paddingTop: 16 },
  rolagem: { flexGrow: 1 },
  // A quadra fica com o que o painel deixa, do piso dela até o tamanho do desenho; depois, cresce ele.
  capa: { flexGrow: 1000, flexBasis: 180, maxHeight: 274 },
  painel: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: cores.cartao,
  },
  titulo: { letterSpacing: -0.5 },
  texto: { marginTop: 8, lineHeight: 23.2 },
  pe: { marginTop: "auto", paddingTop: 16, gap: 10 },
  promessa: { textAlign: "center" },
});
