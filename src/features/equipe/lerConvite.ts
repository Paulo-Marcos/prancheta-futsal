import { lerCodigoDoConvite, type ConviteVisto } from "@/dominio/equipe/convite";
import type { Conta } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import { concluirEntrada, encerrarSessao, lerConta } from "@/infraestrutura/equipe/conta";
import { encerrarSemPerder } from "@/infraestrutura/equipe/lugar";
import {
  guardarConvite,
  lerConviteGuardado,
  lerDonoDaSessao,
} from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { equipesNoBanco } from "./lerMinhaEquipe";
import type { Chegada } from "./useChegada";

export type SituacaoDoConvite =
  | { estado: "nao vale"; falha: Falha }
  | { estado: "nao abriu"; falha: Falha }
  | {
      estado: "aberto";
      codigo: string;
      visto: ConviteVisto;
      /** Nula para quem ainda não entrou. */
      conta: Conta | null;
      falhaAoEntrar: Falha | null;
    };

/** Lê o convite do link ou, na volta do Google, o que ficou guardado antes de ir. */
export function criarLeituraDoConvite(chegada: Chegada): () => Promise<SituacaoDoConvite> {
  let entrada: Promise<Falha | null> | undefined;
  let codigo: string | null | undefined;
  /** O banco não aceitou a sessão que estava no aparelho. */
  let caiu = false;

  return async () => {
    entrada ??= concluirEntrada(chegada);
    const falhaDaEntrada = await entrada;
    codigo ??= await acharCodigo(chegada);
    if (codigo === null) return { estado: "nao vale", falha: "convite_invalido" };

    const dono = await lerDonoDaSessao();
    let visto = await equipesNoBanco.verConvite(codigo);
    if (dono !== null && "falha" in visto && visto.falha === "entre_de_novo") {
      // Ver um convite não pede conta: sem a sessão que não vale mais, ele abre.
      caiu = await encerrarSemPerder(() => encerrarSessao(dono));
      visto = await equipesNoBanco.verConvite(codigo);
    }
    if ("falha" in visto) {
      // Recusado também sem sessão, o problema não é de quem entrou.
      const falha = visto.falha === "entre_de_novo" ? "defeito" : visto.falha;
      return { estado: falha.startsWith("convite_") ? "nao vale" : "nao abriu", falha };
    }
    const conta = await lerConta();
    if ("falha" in conta) return { estado: "nao abriu", falha: conta.falha };
    const falhaAoEntrar = falhaDaEntrada ?? (caiu ? "entre_de_novo" : null);
    return { estado: "aberto", codigo, visto: visto.valor, conta: conta.valor, falhaAoEntrar };
  };
}

async function acharCodigo({ "#": doLink, code, error }: Chegada): Promise<string | null> {
  // Na volta, o Google também escreve depois de `#`: o código do convite é o que ficou guardado.
  const voltou = code !== undefined || error !== undefined;
  if (doLink === undefined || voltou) return lerConviteGuardado();
  const codigo = lerCodigoDoConvite(doLink);
  if (codigo) await guardarConvite(codigo);
  return codigo;
}
