import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useEffectEvent, useState } from "react";
import { StyleSheet, View } from "react-native";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { Botao } from "@/compartilhado/controles/Botao";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { useLeitura } from "@/compartilhado/useLeitura";
import type { Conta, Equipe } from "@/dominio/equipe/equipe";
import { pode } from "@/dominio/equipe/papeis";
import { guardarEscolhida } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { CriarEquipe, NomeDaEquipe } from "./CriarEquipe";
import { Entrar } from "./Entrar";
import { EntreDeNovo } from "./EntreDeNovo";
import { Etapa } from "./Etapa";
import { FolhaDaConta } from "./FolhaDaConta";
import { FolhaDaPessoa } from "./FolhaDaPessoa";
import { FolhaDeConvidar } from "./FolhaDeConvidar";
import { FolhaDeExcluir } from "./FolhaDeExcluir";
import { fraseDaAbertura } from "./frases";
import { criarLeitura, equipesDe } from "./lerMinhaEquipe";
import { Membros } from "./Membros";
import { NaoAbriu } from "./NaoAbriu";
import { Pagina } from "./Pagina";
import { TrocarDeEquipe } from "./TrocarDeEquipe";
import { useChegada } from "./useChegada";
import { useEnvio, type Reler } from "./useEnvio";
import { useQueda } from "./useQueda";

export function TelaDeEquipe() {
  const chegada = useChegada();
  const [buscar] = useState(() => criarLeitura(chegada));
  const { leitura, reler } = useLeitura(buscar);
  const { caiu, relerDepoisDe } = useQueda(reler);
  const [excluiu, setExcluiu] = useState(false);

  if (typeof leitura === "string") {
    return (
      <Pagina>
        <View style={estilos.recado}>
          {leitura === "lendo" ? (
            <Carregando texto="Abrindo a equipe…" />
          ) : (
            <NaoAbriu falha="defeito" aoTentar={() => void reler()} />
          )}
        </View>
      </Pagina>
    );
  }
  if (leitura.estado === "fora") {
    if (caiu || leitura.falha === "entre_de_novo") return <EntreDeNovo />;
    // A `key` traz a falha nova a quem já estava nesta tela.
    return <Entrar key={leitura.falha} falhaDaVolta={leitura.falha} excluiu={excluiu} />;
  }
  if (leitura.estado === "nao abriu") {
    return (
      <Pagina>
        <View style={estilos.recado}>
          <NaoAbriu
            falha={leitura.falha}
            frase={fraseDaAbertura(leitura.falha)}
            aoTentar={() => void reler()}
          />
        </View>
      </Pagina>
    );
  }
  return (
    // Outra aba pode trocar de conta. Pela `key`, nada do que uma abriu passa a valer para a outra.
    <Dentro
      key={leitura.conta.pessoaId}
      {...leitura}
      reler={relerDepoisDe(leitura.conta.pessoaId)}
      aoExcluir={() => setExcluiu(true)}
    />
  );
}

type Folha = "convidar" | "conta" | "criar" | "renomear" | "excluir" | { pessoaId: string };

type Props = {
  conta: Conta;
  equipes: readonly Equipe[];
  escolhida: string | null;
  reler: Reler;
  aoExcluir: () => void;
};

/** Quem entrou: a equipe aberta, ou criar a primeira. */
function Dentro({ conta, equipes, escolhida, reler, aoExcluir }: Props) {
  const [tocada, setTocada] = useState(escolhida);
  const [aberta, setAberta] = useState<{ folha: Folha; equipeId?: string } | null>(null);
  useCriarPedido(() => abrir("criar"));
  /** Quem é dono veio à lista para passar a posse. */
  const [passando, setPassando] = useState(false);
  const nome = useEnvio(reler);
  const equipe = equipes.find(({ id }) => id === tocada) ?? equipes[0] ?? null;
  // A equipe que saiu de baixo da folha leva a folha junto: "Excluir" não pode passar a valer para outra.
  const folha = aberta && aberta.equipeId === equipe?.id ? aberta.folha : null;
  const fechar = () => setAberta(null);

  function abrir(nova: Folha) {
    setAberta({ folha: nova, equipeId: equipe?.id });
    if (typeof nova === "string") setPassando(false);
  }

  function escolher(id: string) {
    setPassando(false);
    setTocada(id);
    // Se o aparelho não guardar, a próxima abertura mostra a primeira equipe: não há o que avisar.
    void guardarEscolhida(id);
  }
  function escolherQuemFica(equipeId: string) {
    escolher(equipeId);
    setPassando(true);
    fechar();
  }
  async function criar(novo: string) {
    let criada: string | null = null;
    await nome.enviar(
      () => equipesDe(conta.pessoaId).criar(novo),
      async (id) => {
        criada = id;
        await (await buscarPacote()).mudarDeLugar(id);
        escolher(id);
        fechar();
      },
    );
    // Só com a equipe nova já lida: é nela que o que a pessoa tem no celular pode entrar.
    if (criada && (await (await buscarPacote()).temOQueLevar())) {
      router.push({ pathname: "/levar", params: { equipe: criada } });
    }
  }

  const suaConta = (
    <Botao
      tipo="secundario"
      aoTocar={() => abrir("conta")}
      style={equipe ? estilos.acao : estilos.noTopo}
    >
      Sua conta
    </Botao>
  );
  const membro =
    typeof folha === "object" && equipe
      ? equipe.membros.find(({ pessoaId }) => pessoaId === folha?.pessoaId)
      : undefined;

  return (
    <Pagina
      acao={
        equipe ? (
          <TrocarDeEquipe
            equipes={equipes}
            aberta={equipe}
            aoEscolher={escolher}
            aoCriar={() => abrir("criar")}
            aoRenomear={pode(equipe.meuPapel, "gerirMembros") ? () => abrir("renomear") : undefined}
            aoExcluir={pode(equipe.meuPapel, "excluirEquipe") ? () => abrir("excluir") : undefined}
          />
        ) : (
          suaConta
        )
      }
    >
      {equipe ? (
        <View style={estilos.corpo}>
          <View style={estilos.acoes}>
            {pode(equipe.meuPapel, "convidarAtleta") && (
              <Botao icone="elo" aoTocar={() => abrir("convidar")} style={estilos.acao}>
                Convidar
              </Botao>
            )}
            {suaConta}
          </View>
          <Membros
            key={equipe.id}
            equipe={equipe}
            eu={conta.pessoaId}
            dica={
              passando && equipe.meuPapel === "dono"
                ? "Toque em quem vai ficar no seu lugar e depois em Passar a posse."
                : undefined
            }
            aoAbrir={(pessoaId) => abrir({ pessoaId })}
          />
        </View>
      ) : (
        <CriarEquipe pessoa={conta.nome} envio={nome} aoCriar={(novo) => void criar(novo)} />
      )}

      {folha === "convidar" && equipe && (
        <FolhaDeConvidar eu={conta.pessoaId} equipe={equipe} reler={reler} aoFechar={fechar} />
      )}
      {folha === "conta" && (
        <FolhaDaConta
          conta={conta}
          equipes={equipes}
          equipe={equipe}
          reler={reler}
          aoExcluir={aoExcluir}
          aoEscolherQuemFica={escolherQuemFica}
          aoFechar={fechar}
        />
      )}
      {folha === "excluir" && equipe && (
        // Alguém entrou ou saiu com a folha aberta: conta de novo e pergunta de novo.
        <FolhaDeExcluir
          key={equipe.membros.length}
          pessoaId={conta.pessoaId}
          equipe={equipe}
          reler={reler}
          aoFechar={fechar}
        />
      )}
      {(folha === "criar" || folha === "renomear") && equipe && (
        <Gaveta
          titulo={folha === "criar" ? "Criar outra equipe" : "Mudar o nome"}
          comFechar
          aoFechar={fechar}
        >
          <Etapa key={folha}>
            {folha === "criar" ? (
              <NomeDaEquipe
                acao="Criar equipe"
                fazendo="Criando…"
                envio={nome}
                aoConfirmar={(novo) => void criar(novo)}
              />
            ) : (
              <NomeDaEquipe
                inicial={equipe.nome}
                acao="Salvar"
                fazendo="Salvando…"
                envio={nome}
                aoConfirmar={(novo) =>
                  void nome.enviar(
                    () => equipesDe(conta.pessoaId).renomear(equipe.id, novo),
                    fechar,
                  )
                }
              />
            )}
          </Etapa>
        </Gaveta>
      )}
      {membro && equipe && (
        <FolhaDaPessoa
          key={membro.pessoaId}
          equipe={equipe}
          membro={membro}
          eu={conta.pessoaId}
          reler={reler}
          aoFechar={fechar}
        />
      )}
    </Pagina>
  );
}

/** Quem tocou em "Criar outra equipe" fora daqui chega com o pedido no endereço, que vale uma vez. */
function useCriarPedido(aoPedir: () => void) {
  const { criar } = useLocalSearchParams<{ criar?: string }>();
  const pedir = useEffectEvent(aoPedir);
  useEffect(() => {
    if (criar === undefined) return;
    router.setParams({ criar: undefined });
    pedir();
  }, [criar]);
}

const estilos = StyleSheet.create({
  recado: { paddingHorizontal: 20, paddingTop: 6 },
  corpo: { flex: 1, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16, gap: 16 },
  acoes: { flexDirection: "row", gap: 10 },
  acao: { flex: 1 },
  noTopo: { minHeight: 44, paddingHorizontal: 14 },
});
