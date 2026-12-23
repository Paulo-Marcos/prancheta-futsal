import { primeiroNome } from "@/dominio/equipe/nomes";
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

/** O app pode ter sido atualizado, ou a parte só não veio desta vez: não se diz o que não se sabe. */
export const ABRIR_DE_NOVO = "Se continuar assim, feche o app e abra outra vez.";
const NADA_SE_PERDEU = "Nada seu foi perdido.";
const COM_VOCE = "O que você fez pode ficar só neste celular.";

/** O que houve com o que a pessoa mandou salvar na equipe. */
export function explicarRecusa(recusa: NaoSubiu, tipo: Tipo): Recusa {
  const { motivo, quem, quando, foiEla, cancelado, soCancelou, semPapel } = recusa;
  const cancelou = cancelado
    ? " O treino foi cancelado, e continua cancelado se você trocar pela sua."
    : "";
  const esta = tipo === "tatica" ? "esta tática" : "este treino";
  switch (motivo) {
    case "mudou_no_servidor":
      if (soCancelou && quando) {
        return {
          titulo: foiEla
            ? "Você já tinha cancelado este treino"
            : `${primeiroNome(quem ?? "") || "Alguém"} cancelou este treino`,
          texto: `${foiEla ? `Foi ${dizerQuando(quando)}, neste ou em outro celular.` : contarQuando("Foi", quando)} Se trocar pela sua versão, o treino continua cancelado.`,
          saidas: "escolher",
        };
      }
      if (foiEla && quando) {
        return {
          titulo: `Você já tinha mudado ${esta}`,
          texto: `A equipe tem a que você salvou ${dizerQuando(quando)}, neste ou em outro celular.${cancelou} ${NADA_SE_PERDEU}`,
          saidas: "escolher",
        };
      }
      return {
        titulo: `${primeiroNome(quem ?? "") || "Alguém"} mudou ${esta}`,
        texto: `${quando ? contarQuando("A mudança foi salva", quando) : "Foi enquanto você editava."}${cancelou} ${NADA_SE_PERDEU}`,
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
        titulo: semPapel ? SEM_PAPEL[semPapel].titulo : "A equipe não aceitou esta mudança",
        texto: semPapel ? `${SEM_PAPEL[semPapel].texto}${COM_VOCE}` : COM_VOCE,
        saidas: "ficar com ela",
      };
    case "entre_de_novo":
      return {
        titulo: "Entre de novo",
        texto: `Sua entrada neste celular não vale mais. O que você fez está guardado: entre de novo na aba Equipe para enviar, ou fique com ele só aqui.`,
        saidas: "ficar com ela",
      };
    case "outra_conta":
      return {
        titulo: "Outra pessoa entrou neste celular",
        texto:
          "A sua mudança não foi para a equipe, porque sairia no nome de quem entrou agora. Ela pode ficar só neste celular.",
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
    case "app_mudou":
      return {
        titulo: "Faltou baixar uma parte do app",
        texto: `A mudança está guardada neste celular. Tente de novo. ${ABRIR_DE_NOVO}`,
        saidas: "tentar",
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

/** Só se diz o que se sabe: o banco recusa sem contar por quê. */
const SEM_PAPEL = {
  mudou: { titulo: "Você não pode mais mudar a equipe", texto: "O seu papel nela mudou. " },
  saiu: { titulo: "Você não está mais na equipe", texto: "" },
};

/** É o máximo, com o que não aparece mais na lista. */
const LIMITE: Record<Tipo, string> = {
  tatica: "É o máximo, contando as arquivadas. Para entrar outra, apague uma.",
  treino: "É o máximo, contando os cancelados.",
};

function contarQuando(oQue: string, quando: string): string {
  const foiHoje = lerRelogio(new Date(quando)).dia === lerRelogio().dia;
  return `${oQue} ${dizerQuando(quando)}${foiHoje ? ", enquanto você editava" : ""}.`;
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
    case "app_mudou":
      return `Faltou baixar uma parte do app. Tente de novo. ${ABRIR_DE_NOVO}`;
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
    case "outra_conta":
      return "Outra pessoa entrou neste celular. Abra o app de novo.";
    case "entre_de_novo":
      return "Sua entrada não vale mais. Entre de novo na aba Equipe.";
    default:
      return "Não deu certo. O problema é nosso, não seu. Tente de novo daqui a pouco.";
  }
}
