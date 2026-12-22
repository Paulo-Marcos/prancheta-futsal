import { useState } from "react";
import { StyleSheet, View } from "react-native";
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
import { fraseDaAbertura } from "./frases";
import { criarLeitura, equipesNoBanco } from "./lerMinhaEquipe";
import { Membros } from "./Membros";
import { NaoAbriu } from "./NaoAbriu";
import { Pagina } from "./Pagina";
import { TrocarDeEquipe } from "./TrocarDeEquipe";
import { useChegada } from "./useChegada";
import { useEnvio } from "./useEnvio";

export function TelaDeEquipe() {
  const chegada = useChegada();
  const [buscar] = useState(() => criarLeitura(chegada));
  const { leitura, reler } = useLeitura(buscar);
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
    if (leitura.falha === "entre_de_novo") return <EntreDeNovo />;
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
  return <Dentro {...leitura} reler={reler} aoExcluir={() => setExcluiu(true)} />;
}

type Folha = "convidar" | "conta" | "criar" | "renomear" | { pessoaId: string };

type Props = {
  conta: Conta;
  equipes: readonly Equipe[];
  escolhida: string | null;
  reler: () => Promise<unknown>;
  aoExcluir: () => void;
};

/** Quem entrou: a equipe aberta, ou criar a primeira. */
function Dentro({ conta, equipes, escolhida, reler, aoExcluir }: Props) {
  const [tocada, setTocada] = useState(escolhida);
  const [folha, setFolha] = useState<Folha | null>(null);
  const nome = useEnvio(reler);
  const equipe = equipes.find(({ id }) => id === tocada) ?? equipes[0] ?? null;
  const fechar = () => setFolha(null);

  function escolher(id: string) {
    setTocada(id);
    // Se o aparelho não guardar, a próxima abertura mostra a primeira equipe: não há o que avisar.
    void guardarEscolhida(id);
  }
  const criar = (novo: string) =>
    void nome.enviar(
      () => equipesNoBanco.criar(novo),
      (id) => {
        escolher(id);
        fechar();
      },
    );

  const suaConta = (
    <Botao
      tipo="secundario"
      aoTocar={() => setFolha("conta")}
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
            aoCriar={() => setFolha("criar")}
            aoRenomear={
              pode(equipe.meuPapel, "gerirMembros") ? () => setFolha("renomear") : undefined
            }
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
              <Botao icone="elo" aoTocar={() => setFolha("convidar")} style={estilos.acao}>
                Convidar
              </Botao>
            )}
            {suaConta}
          </View>
          <Membros
            key={equipe.id}
            equipe={equipe}
            eu={conta.pessoaId}
            aoAbrir={(pessoaId) => setFolha({ pessoaId })}
          />
        </View>
      ) : (
        <CriarEquipe pessoa={conta.nome} envio={nome} aoCriar={criar} />
      )}

      {folha === "convidar" && equipe && <FolhaDeConvidar equipe={equipe} aoFechar={fechar} />}
      {folha === "conta" && (
        <FolhaDaConta
          conta={conta}
          equipes={equipes}
          equipe={equipe}
          reler={reler}
          aoExcluir={aoExcluir}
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
                aoConfirmar={criar}
              />
            ) : (
              <NomeDaEquipe
                inicial={equipe.nome}
                acao="Salvar"
                fazendo="Salvando…"
                envio={nome}
                aoConfirmar={(novo) =>
                  void nome.enviar(() => equipesNoBanco.renomear(equipe.id, novo), fechar)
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
          ehVoce={membro.pessoaId === conta.pessoaId}
          reler={reler}
          aoFechar={fechar}
        />
      )}
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  recado: { paddingHorizontal: 20, paddingTop: 6 },
  corpo: { flex: 1, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16, gap: 16 },
  acoes: { flexDirection: "row", gap: 10 },
  acao: { flex: 1 },
  noTopo: { minHeight: 44, paddingHorizontal: 14 },
});
