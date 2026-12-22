import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import type { Volta } from "@/compartilhado/controles/Topo";
import { alternarComEspaco } from "@/compartilhado/controles/alternarComEspaco";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Caixa } from "@/compartilhado/controles/Caixa";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { alturas, cores, fontes, raios } from "@/compartilhado/tema/tema";
import type { Variante } from "@/dominio/jogada/jogada";
import { filtrarTaticas, type Tatica } from "@/dominio/tatica/tatica";
import { LIMITES_DO_TREINO } from "@/dominio/treino/limites";
import type { Escolha } from "@/dominio/treino/roteiro";
import type { Item } from "@/dominio/treino/treino";
import { Quadro } from "./Quadro";

type Props = {
  taticas: readonly Tatica[];
  roteiro: readonly Item[];
  escolhas: readonly Escolha[];
  aoMarcar: (escolhas: Escolha[]) => void;
  volta: Volta;
  /** A pessoa quis voltar com táticas marcadas. */
  perguntando: boolean;
  aoFicar: () => void;
  /** Volta ao roteiro com estas. */
  aoEncerrar: (colocadas: readonly Escolha[]) => void;
};

/** Marca variantes de quantas táticas quiser. Entram na ordem em que foram marcadas. */
export function EtapaDasTaticas(props: Props) {
  const { taticas, roteiro, escolhas, aoMarcar, volta, perguntando, aoFicar, aoEncerrar } = props;
  const [busca, setBusca] = useState("");
  const colocar = {
    nome: `Colocar ${escolhas.length} no roteiro`,
    aoTocar: () => aoEncerrar(escolhas),
  };
  const cabem = LIMITES_DO_TREINO.itens - roteiro.length;
  const cheio = escolhas.length >= cabem;
  const achadas = filtrarTaticas(taticas, { busca, tipo: null });

  function alternar(escolha: Escolha) {
    const semEla = escolhas.filter((esta) => !ehAMesma(esta, escolha));
    if (semEla.length < escolhas.length) aoMarcar(semEla);
    else if (!cheio) aoMarcar([...escolhas, escolha]);
  }

  return (
    <Quadro
      titulo="Escolher táticas"
      volta={volta}
      comBarra
      rodape={
        escolhas.length > 0 ? (
          <>
            {cheio && (
              <Texto role="status" tamanho={14} cor={cores.suave}>
                {`São ${LIMITES_DO_TREINO.itens} itens, o limite do treino.`}
              </Texto>
            )}
            <Botao aoTocar={colocar.aoTocar}>{colocar.nome}</Botao>
          </>
        ) : (
          <View style={estilos.semEscolha}>
            <Texto cor={cores.suave}>Marque as variantes que entram no treino.</Texto>
          </View>
        )
      }
    >
      <View style={estilos.busca}>
        <View style={estilos.lupa}>
          <Icone nome="busca" cor={cores.suave} tamanho={22} />
        </View>
        <TextInput
          aria-label="Buscar tática"
          placeholder="Buscar tática"
          placeholderTextColor={cores.suave}
          inputMode="search"
          autoCorrect={false}
          value={busca}
          onChangeText={setBusca}
          style={estilos.campo}
        />
      </View>
      <ScrollView
        testID="lista-de-taticas"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={estilos.lista}
      >
        {achadas.map((tatica, i) => (
          <CartaoDeEscolha
            key={tatica.id}
            tatica={tatica}
            comFoco={i === 0 && busca === ""}
            estaMarcada={(variante) =>
              escolhas.some((escolha) => ehAMesma(escolha, { tatica, variante }))
            }
            estaNoRoteiro={(variante) =>
              roteiro.some(
                (item) =>
                  item.tipo === "tatica" &&
                  item.tatica.id === tatica.id &&
                  item.variante.id === variante.id,
              )
            }
            aoAlternar={(variante) => alternar({ tatica, variante })}
          />
        ))}
        <View aria-live="polite">
          {taticas.length === 0 && (
            <Aviso
              icone="arquivar"
              titulo="Todas estão arquivadas"
              texto="Desarquive uma em Táticas para colocar no treino."
            />
          )}
          {taticas.length > 0 && achadas.length === 0 && (
            <Aviso
              icone="busca"
              titulo={`Nada com “${busca.trim()}”`}
              texto="Mude a palavra ou veja a lista toda."
              acao={{ nome: "Ver todas", aoTocar: () => setBusca(""), tipo: "secundario" }}
            />
          )}
        </View>
      </ScrollView>
      {perguntando && (
        <Gaveta
          titulo={`Voltar sem colocar ${escolhas.length === 1 ? "a tática" : "as táticas"}?`}
          apoio={
            escolhas.length === 1
              ? "1 variante marcada ainda não entrou no roteiro."
              : `${escolhas.length} variantes marcadas ainda não entraram no roteiro.`
          }
          aoFechar={aoFicar}
        >
          <View style={estilos.pilha}>
            <Botao aoTocar={colocar.aoTocar}>{colocar.nome}</Botao>
            <Botao tipo="secundario" aoTocar={aoFicar}>
              Continuar escolhendo
            </Botao>
            <Botao tipo="perigo" aoTocar={() => aoEncerrar([])}>
              Voltar sem colocar
            </Botao>
          </View>
        </Gaveta>
      )}
    </Quadro>
  );
}

function ehAMesma(a: Escolha, b: Escolha): boolean {
  return a.tatica.id === b.tatica.id && a.variante.id === b.variante.id;
}

type CartaoProps = {
  tatica: Tatica;
  comFoco: boolean;
  estaMarcada: (variante: Variante) => boolean;
  estaNoRoteiro: (variante: Variante) => boolean;
  aoAlternar: (variante: Variante) => void;
};

function CartaoDeEscolha(props: CartaoProps) {
  const { tatica, comFoco, estaMarcada, estaNoRoteiro, aoAlternar } = props;
  return (
    <View role="group" aria-label={tatica.nome} style={estilos.cartao}>
      <View style={estilos.tatica}>
        <View style={estilos.miniatura}>
          <Miniatura desenho={tatica.variantes[0].desenho} {...tatica.capa} />
        </View>
        <Texto role="heading" aria-level={2} tamanho={17} peso={700} style={estilos.nome}>
          {tatica.nome}
        </Texto>
      </View>
      {tatica.variantes.map((variante, i) => (
        <LinhaDeVariante
          key={variante.id}
          nome={variante.nome}
          comFoco={comFoco && i === 0}
          marcada={estaMarcada(variante)}
          noRoteiro={estaNoRoteiro(variante)}
          aoAlternar={() => aoAlternar(variante)}
        />
      ))}
    </View>
  );
}

type LinhaProps = {
  nome: string;
  comFoco: boolean;
  marcada: boolean;
  noRoteiro: boolean;
  aoAlternar: () => void;
};

function LinhaDeVariante({ nome, comFoco, marcada, noRoteiro, aoAlternar }: LinhaProps) {
  const linha = useRef<ComponentRef<typeof View>>(null);
  useFocoAoAbrir(linha, comFoco);
  return (
    <Pressable
      ref={linha}
      role="checkbox"
      aria-checked={marcada}
      onPress={aoAlternar}
      onKeyDown={alternarComEspaco(aoAlternar)}
      style={estilos.linha}
    >
      <Caixa marcada={marcada} />
      <Texto tamanho={16} style={estilos.nome}>
        {nome}
      </Texto>
      {noRoteiro && (
        <Texto tamanho={14} cor={cores.suave}>
          Já no roteiro
        </Texto>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  busca: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6 },
  lupa: { position: "absolute", left: 34, top: 25, zIndex: 1, pointerEvents: "none" },
  campo: {
    height: alturas.campo,
    paddingLeft: 46,
    paddingRight: 14,
    borderRadius: raios.campo,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    fontFamily: fontes[400],
    fontSize: 16,
    color: cores.tinta,
  },
  lista: { paddingHorizontal: 20, paddingVertical: 6, gap: 10 },
  cartao: {
    paddingHorizontal: 14,
    paddingTop: 8,
    borderRadius: raios.cartao,
    backgroundColor: cores.cartao,
    boxShadow: "0 1px 2px rgba(12,27,51,0.08)",
  },
  tatica: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 8 },
  miniatura: { width: 46, height: 44, borderRadius: 10, overflow: "hidden" },
  nome: { flex: 1 },
  linha: {
    minHeight: alturas.toque,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  pilha: { gap: 10 },
  semEscolha: { minHeight: alturas.botao, alignItems: "center", justifyContent: "center" },
});
