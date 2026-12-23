import { Redirect, usePathname } from "expo-router";
import { useSyncExternalStore } from "react";
import { acharConviteNoCaminho, escreverLinkDoConvite } from "@/dominio/equipe/convite";
import { escreverLink, lerMensagem } from "@/dominio/link/link";
import { LinkQuebrado } from "@/features/taticas/compartilhar/CascaDaRecebida";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";

/** Há aplicativo que troca o `#` do link por `%23`: aí a tática ou o convite chega no caminho, e não depois dele. */
export default function RotaNaoEncontrada() {
  const caminho = usePathname();
  // A página exportada é a mesma para todo endereço: o que este traz só entra depois dela.
  const montou = useSyncExternalStore(semAviso, sim, nao);
  const convite = montou && EQUIPE_LIGADA ? acharConviteNoCaminho(caminho) : null;
  if (convite) return <Redirect href={escreverLinkDoConvite(convite)} />;
  const link = montou ? lerMensagem(caminho) : null;
  if (link === null) return <TelaNaoEncontrada />;
  if ("problema" in link) return <LinkQuebrado problema={link.problema} />;
  return <Redirect href={escreverLink(link.tatica) as `/recebida#${string}`} />;
}

const semAviso = () => () => {};
const sim = () => true;
const nao = () => false;
