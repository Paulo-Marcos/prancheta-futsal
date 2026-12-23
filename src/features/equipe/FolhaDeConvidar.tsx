import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { Chips } from "@/compartilhado/controles/Chips";
import { EnvioDeLink } from "@/compartilhado/controles/EnvioDeLink";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import {
  escreverLinkDoConvite,
  VALIDADES,
  type Convite,
  type PapelDoConvite,
  type Validade,
} from "@/dominio/equipe/convite";
import type { Falha } from "@/dominio/equipe/falhas";
import { NOME_DO_PAPEL, PESSOAS_MAXIMAS, type Equipe } from "@/dominio/equipe/equipe";
import { pode } from "@/dominio/equipe/papeis";
import { nomearData } from "@/dominio/treino/dia";
import { enderecoCompleto } from "@/infraestrutura/aparelho/compartilhar";
import { lerRelogio } from "@/infraestrutura/aparelho/relogio";
import { EscolhaDePapel } from "./EscolhaDePapel";
import { Etapa } from "./Etapa";
import { fraseDoLink } from "./frases";
import { equipesDe } from "./lerMinhaEquipe";
import { useEnvio, type Reler } from "./useEnvio";

type Props = {
  /** Quem usa o app. */
  eu: string;
  equipe: Equipe;
  reler: Reler;
  aoFechar: () => void;
};

/** Cria um link, mostra-o uma vez e deixa cancelar. O banco não o devolve depois. */
export function FolhaDeConvidar({ eu, equipe, reler, aoFechar }: Props) {
  const [convite, setConvite] = useState<Convite | null>(null);
  const [recado, setRecado] = useState<string | null>(null);

  if (convite === null) {
    return (
      <Gaveta titulo="Convidar" comFechar aoFechar={aoFechar}>
        <Etapa key="escolher">
          <Escolha eu={eu} equipe={equipe} reler={reler} recado={recado} aoCriar={setConvite} />
        </Etapa>
      </Gaveta>
    );
  }
  function esquecer() {
    setConvite(null);
    setRecado("Link cancelado. Quem abrir não entra mais.");
  }
  return (
    <Gaveta titulo="Link pronto" comFechar aoFechar={aoFechar}>
      <Etapa key="pronto">
        <Pronto eu={eu} equipe={equipe} reler={reler} convite={convite} aoCancelar={esquecer} />
      </Etapa>
    </Gaveta>
  );
}

type PropsDaEscolha = {
  eu: string;
  equipe: Equipe;
  reler: Reler;
  /** O que acabou de acontecer com o link anterior. */
  recado: string | null;
  aoCriar: (convite: Convite) => void;
};

function Escolha({ eu, equipe, reler, recado, aoCriar }: PropsDaEscolha) {
  const [papel, setPapel] = useState<PapelDoConvite>("atleta");
  const [dias, setDias] = useState<Validade>(7);
  const [cancelados, setCancelados] = useState(false);
  const podeEditor = pode(equipe.meuPapel, "convidarEditor");
  const { abertos, recontar } = useLinksAbertos(eu, equipe.id, podeEditor);
  const atualizar: Reler = (falha) => (mudaATela(falha) ? reler(falha) : recontar());
  const criacao = useEnvio(atualizar);
  const limpeza = useEnvio(atualizar);
  const falha = criacao.falha ?? limpeza.falha;

  return (
    <>
      {podeEditor ? (
        <EscolhaDePapel rotulo="Quem abrir entra como" escolhido={papel} aoEscolher={setPapel} />
      ) : (
        <Texto tamanho={16}>
          Quem abrir entra como <Texto peso={700}>atleta</Texto>.
        </Texto>
      )}
      <View style={estilos.validade}>
        <Texto tamanho={14} peso={700} cor={cores.suave}>
          O link vale por
        </Texto>
        <Chips
          rotulo="O link vale por"
          opcoes={VALIDADES.map((valor) => ({
            valor: String(valor),
            nome: valor === 1 ? "1 dia" : `${valor} dias`,
          }))}
          escolhida={String(dias)}
          aoEscolher={(valor) => setDias(Number(valor) as Validade)}
        />
      </View>
      {falha ? (
        <Alerta {...fraseDoLink(falha)} />
      ) : (
        (recado ?? cancelados) && (
          <Texto role="status" tamanho={14} peso={600}>
            {cancelados ? "Links cancelados. Quem abrir não entra mais." : recado}
          </Texto>
        )
      )}
      <Botao
        aoTocar={() =>
          void criacao.enviar(() => equipesDe(eu).convidar(equipe.id, papel, dias), aoCriar)
        }
      >
        {criacao.enviando ? "Criando…" : "Criar link"}
      </Botao>
      {abertos > 0 && (
        <Botao
          tipo="perigo"
          style={estilos.baixo}
          aoTocar={() =>
            void limpeza.enviar(
              () => equipesDe(eu).cancelarConvites(equipe.id),
              () => setCancelados(true),
            )
          }
        >
          {limpeza.enviando
            ? "Cancelando…"
            : abertos === 1
              ? "Cancelar 1 link que ainda vale"
              : `Cancelar ${abertos} links que ainda valem`}
        </Botao>
      )}
    </>
  );
}

/** Os links já mandados não se veem de novo, mas dá para cancelar o que ainda abre. */
function useLinksAbertos(eu: string, equipeId: string, podeEditor: boolean) {
  const [abertos, setAbertos] = useState(0);
  const contar = () =>
    equipesDe(eu).contarConvites(equipeId, podeEditor ? ["atleta", "editor"] : ["atleta"]);

  useEffect(() => {
    let vale = true;
    void equipesDe(eu)
      .contarConvites(equipeId, podeEditor ? ["atleta", "editor"] : ["atleta"])
      .then((resposta) => vale && "valor" in resposta && setAbertos(resposta.valor));
    return () => {
      vale = false;
    };
  }, [eu, equipeId, podeEditor]);

  async function recontar() {
    const resposta = await contar();
    if ("valor" in resposta) setAbertos(resposta.valor);
  }
  return { abertos, recontar };
}

type PropsDoPronto = Omit<Props, "aoFechar"> & { convite: Convite; aoCancelar: () => void };

function Pronto({ eu, equipe, reler, convite, aoCancelar }: PropsDoPronto) {
  const cancelamento = useEnvio(async (falha) => (mudaATela(falha) ? reler(falha) : undefined));
  const endereco = enderecoCompleto(escreverLinkDoConvite(convite.codigo));
  const vagas = PESSOAS_MAXIMAS - equipe.membros.length;
  const ateQuando = nomearData(lerRelogio(new Date(convite.expiraEm)).dia, lerRelogio().dia);
  return (
    <>
      <Texto tamanho={16} style={estilos.explicacao}>
        Mande no grupo da equipe. Quem abrir entra como{" "}
        <Texto tamanho={16} peso={700}>
          {NOME_DO_PAPEL[convite.papel].toLowerCase()}
        </Texto>
        .
      </Texto>
      <EnvioDeLink
        titulo={`Convite para ${equipe.nome} no Prancheta`}
        rotulo="Link do convite"
        endereco={endereco}
      >
        <View style={estilos.link}>
          <Texto peso={500} numberOfLines={1}>
            {encurtar(endereco)}
          </Texto>
        </View>
        <Texto tamanho={14} cor={cores.suave}>
          {`Vale até ${ateQuando}. ${dizerVagas(vagas)}`}
        </Texto>
      </EnvioDeLink>
      {cancelamento.falha && <Alerta {...fraseDoLink(cancelamento.falha)} />}
      <Botao
        tipo="perigo"
        style={estilos.baixo}
        aoTocar={() =>
          void cancelamento.enviar(() => equipesDe(eu).cancelarConvite(convite.id), aoCancelar)
        }
      >
        {cancelamento.enviando ? "Cancelando…" : "Cancelar este link"}
      </Botao>
    </>
  );
}

/** Só a sessão que caiu ou trocou muda a tela toda: o resto se resolve nesta folha. */
const mudaATela = (falha: Falha | null) => falha === "entre_de_novo" || falha === "outra_conta";

/** "prancheta-futsal/convite#k3v…": o bastante para reconhecer, sem mostrar o código inteiro. */
function encurtar(endereco: string): string {
  const [caminho = "", codigo = ""] = endereco.split("#");
  return `${caminho.split("/").slice(-2).join("/")}#${codigo.slice(0, 3)}…`;
}

function dizerVagas(vagas: number): string {
  if (vagas <= 0) return "A equipe está cheia.";
  return vagas === 1 ? "Cabe mais 1 pessoa." : `Cabem mais ${vagas} pessoas.`;
}

const estilos = StyleSheet.create({
  validade: { gap: 8 },
  baixo: { minHeight: 44 },
  explicacao: { lineHeight: 23.2 },
  link: { padding: 12, borderRadius: 10, backgroundColor: cores.fundo },
});
