import type { Href } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Chips } from "@/compartilhado/controles/Chips";
import { SISTEMAS, type Tatica } from "@/dominio/tatica/tatica";
import type { GrupoDeTipos } from "@/dominio/tatica/tipos";
import { EscolhaDeTipo } from "./EscolhaDeTipo";
import { Formulario, Grupo } from "./Formulario";
import { NaoSalvou, SairSemSalvar } from "./janelas";
import { useSaidaProtegida } from "./useSaidaProtegida";

type Props = {
  tatica: Tatica;
  grupos: readonly GrupoDeTipos[];
  /** Diz se guardou. */
  aoCriarTipo: (tipo: string) => Promise<boolean>;
  volta: { para: Href; nome: string };
  /** Diz se guardou. */
  aoSalvar: (tatica: Tatica) => Promise<boolean>;
  aoConcluir: () => void;
};

const OPCOES_DE_SISTEMA = SISTEMAS.map((sistema) => ({ valor: sistema as string, nome: sistema }));

export function TelaDeDetalhes(props: Props) {
  const { tatica: original, grupos, aoCriarTipo, volta, aoSalvar, aoConcluir } = props;
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  const [tatica, setTatica] = useState(original);
  const [falhou, setFalhou] = useState(false);
  const nome = tatica.nome.trim();
  const mudou = JSON.stringify(tatica) !== JSON.stringify(original);
  const saida = useSaidaProtegida(mudou);

  async function salvar(): Promise<boolean> {
    if (!nome) {
      campo.current?.focus();
      return false;
    }
    const guardou = await aoSalvar({ ...tatica, nome, texto: tatica.texto?.trim() || undefined });
    setFalhou(!guardou);
    return guardou;
  }

  async function concluir() {
    if (mudou && !(await salvar())) return;
    saida.liberar();
    aoConcluir();
  }

  async function salvarESair() {
    if (await salvar()) saida.sair();
    else saida.ficar();
  }

  return (
    <>
      <Formulario
        titulo="Detalhes"
        volta={volta}
        acao={{ nome: "Salvar tática", aoTocar: () => void concluir() }}
      >
        <CampoDeTexto
          ref={campo}
          rotulo="Nome"
          value={tatica.nome}
          onChangeText={(novo) => setTatica({ ...tatica, nome: novo })}
          maxLength={60}
          erro={nome ? null : "Dê um nome à tática."}
        />
        <EscolhaDeTipo
          grupos={grupos}
          tipo={tatica.tipo}
          aoEscolher={(tipo) => setTatica((atual) => ({ ...atual, tipo }))}
          aoCriar={aoCriarTipo}
        />
        <Grupo nome="Sistema (opcional)">
          <Chips
            rotulo="Sistema (opcional)"
            opcoes={OPCOES_DE_SISTEMA}
            escolhida={tatica.sistema ?? null}
            aoEscolher={(sistema) => setTatica({ ...tatica, sistema })}
            aoDesmarcar={() => setTatica({ ...tatica, sistema: undefined })}
          />
        </Grupo>
        <CampoDeTexto
          rotulo="Orientação para a equipe"
          value={tatica.texto ?? ""}
          onChangeText={(texto) => setTatica({ ...tatica, texto: texto || undefined })}
          alto={120}
          maxLength={600}
        />
      </Formulario>
      {saida.pedindo && (
        <SairSemSalvar
          perda={`As mudanças em ${original.nome} ainda não foram salvas.`}
          aoSalvar={() => void salvarESair()}
          aoFicar={saida.ficar}
          aoDescartar={saida.sair}
        />
      )}
      {falhou && !saida.pedindo && <NaoSalvou aoFechar={() => setFalhou(false)} />}
    </>
  );
}
