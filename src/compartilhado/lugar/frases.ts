import { primeiroNome } from "@/dominio/equipe/equipe";
import { nomearData } from "@/dominio/treino/dia";
import { nomearHora } from "@/dominio/treino/hora";
import { lerRelogio } from "@/infraestrutura/aparelho/relogio";
import type { Alvo } from "@/infraestrutura/equipe/rascunhos";
import type { NaoSubiu } from "@/infraestrutura/equipe/recusa";

type Tipo = Alvo["tipo"];

/** O que a pessoa pode fazer com o que não subiu. */
export type Saidas =
  /** Tentar outra vez, agora ou depois. */
  | "tentar"
  /** Alguém mudou antes: escolher entre as duas. */
  | "escolher"
  /** Não vai para a equipe: fica com ela. */
  | "ficar com ela";

type Recusa = { titulo: string; texto: string; saidas: Saidas };

const NADA_SE_PERDEU = "Nada seu foi perdido.";
const COM_VOCE = "O que você fez pode ficar só neste celular.";

/** O que houve com o que a pessoa mandou salvar na equipe. */
export function explicarRecusa({ motivo, quem, quando, foiEla }: NaoSubiu, tipo: Tipo): Recusa {
  const esta = tipo === "tatica" ? "esta tática" : "este treino";
  switch (motivo) {
    case "mudou_no_servidor":
      if (foiEla && quando) {
        return {
          titulo: `Você já tinha mudado ${esta}`,
          texto: `A equipe tem a que você salvou ${dizerQuando(quando)}, neste ou em outro celular. ${NADA_SE_PERDEU}`,
          saidas: "escolher",
        };
      }
      return {
        titulo: `${primeiroNome(quem ?? "") || "Alguém"} mudou ${esta}`,
        texto: `${quando ? contarQuando(quando) : "Foi enquanto você editava."} ${NADA_SE_PERDEU}`,
        saidas: "escolher",
      };
    case "apagada":
      return {
        titulo: `Alguém apagou ${esta}`,
        texto: `Foi enquanto você editava. ${COM_VOCE}`,
        saidas: "ficar com ela",
      };
    case "sem_permissao":
      return {
        titulo: "Você não pode mais mudar a equipe",
        texto: `O seu papel nela mudou. ${COM_VOCE}`,
        saidas: "ficar com ela",
      };
    case "entre_de_novo":
      return {
        titulo: "Entre de novo",
        texto: `Sua entrada neste celular não vale mais. O que você fez está guardado: entre de novo na aba Equipe para enviar, ou fique com ele só aqui.`,
        saidas: "ficar com ela",
      };
    case "limite_atingido":
      return {
        titulo: tipo === "tatica" ? "A equipe já tem 500 táticas" : "A equipe já tem 2.000 treinos",
        texto: `${LIMITE[tipo]} ${COM_VOCE}`,
        saidas: "ficar com ela",
      };
    case "documento_invalido":
      return {
        titulo: `A equipe não aceitou ${esta}`,
        texto: `O problema é nosso, não seu. ${COM_VOCE}`,
        saidas: "ficar com ela",
      };
    case "sem_internet":
      return {
        titulo: "Sem internet para salvar",
        texto:
          "A equipe ainda não vê esta mudança. Ela está guardada neste celular, mesmo se você fechar o app.",
        saidas: "tentar",
      };
    default:
      return {
        titulo: "Não foi possível salvar",
        texto:
          "O problema é nosso, não seu. A mudança está guardada neste celular, mesmo se você fechar o app.",
        saidas: "tentar",
      };
  }
}

/** É o máximo, com o que não aparece mais na lista. */
const LIMITE: Record<Tipo, string> = {
  tatica: "É o máximo, contando as arquivadas. Para entrar outra, apague uma.",
  treino: "É o máximo, contando os cancelados.",
};

function contarQuando(quando: string): string {
  const foiHoje = lerRelogio(new Date(quando)).dia === lerRelogio().dia;
  return `A mudança foi salva ${dizerQuando(quando)}${foiHoje ? ", enquanto você editava" : ""}.`;
}

function dizerQuando(quando: string): string {
  const hoje = lerRelogio().dia;
  const { dia, hora } = lerRelogio(new Date(quando));
  const as = `às ${nomearHora(hora)}`;
  return dia === hoje ? as : `em ${nomearData(dia, hoje)}, ${as}`;
}

/** Numa linha, para o que não tinha rascunho: nada mudou, e a pessoa pode pedir outra vez. */
export function resumirRecusa({ motivo }: NaoSubiu): string {
  switch (motivo) {
    case "sem_internet":
      return "Sem internet. Confira o sinal e tente de novo.";
    case "sem_permissao":
      return "Você não pode mais mudar a equipe. Fale com o técnico.";
    case "nada_mudou":
    case "mudou_no_servidor":
      return "Alguém mexeu nisto antes de você. Veja como está agora.";
    case "apagada":
      return "Alguém apagou isto da equipe.";
    case "limite_atingido":
      return "A equipe chegou ao máximo: 500 táticas e 2.000 treinos.";
    case "entre_de_novo":
      return "Sua entrada não vale mais. Entre de novo na aba Equipe.";
    default:
      return "Não deu certo. O problema é nosso, não seu. Tente de novo daqui a pouco.";
  }
}
