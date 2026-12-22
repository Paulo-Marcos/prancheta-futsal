import { lerCodigoDoConvite, type ConviteVisto } from "@/dominio/equipe/convite";
import type { Conta } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import { concluirEntrada, lerConta } from "@/infraestrutura/equipe/conta";
import { guardarConvite, lerConviteGuardado } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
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

  return async () => {
    entrada ??= concluirEntrada(chegada);
    const falhaAoEntrar = await entrada;
    codigo ??= await acharCodigo(chegada);
    if (codigo === null) return { estado: "nao vale", falha: "convite_invalido" };

    const [visto, conta] = await Promise.all([equipesNoBanco.verConvite(codigo), lerConta()]);
    if ("falha" in visto) {
      const { falha } = visto;
      return { estado: falha.startsWith("convite_") ? "nao vale" : "nao abriu", falha };
    }
    if ("falha" in conta) return { estado: "nao abriu", falha: conta.falha };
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
