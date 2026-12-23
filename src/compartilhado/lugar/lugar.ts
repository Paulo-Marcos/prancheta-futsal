import { pode } from "@/dominio/equipe/papeis";
import type { Equipe } from "@/dominio/equipe/equipe";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import type { DeQuem } from "@/infraestrutura/equipe/rascunhos";

/** Só neste celular ela pode tudo; na equipe, depende do papel. */
export const podeEditar = (lugar: Pick<Lugar, "equipe"> | null): boolean =>
  !lugar?.equipe || pode(lugar.equipe.meuPapel, "editarConteudo");

/** Em que equipe se grava, e em nome de quem. Nulo em "Só neste celular". */
export const acharDeQuem = (lugar: Lugar | null): DeQuem | null =>
  lugar?.equipe ? { equipeId: lugar.equipe.id, pessoaId: lugar.pessoaId } : null;

/** As equipes em que ela pode pôr o que é dela. */
export const acharOndeEdita = (lugar: Lugar | null): readonly Equipe[] =>
  (lugar?.equipes ?? []).filter(({ meuPapel }) => pode(meuPapel, "editarConteudo"));
