import { useEffect, useState } from "react";
import { cores } from "../tema/tema";
import { Texto } from "./Texto";

/** Antes disto a leitura quase sempre já terminou, e o recado só piscaria. */
const DEMORA_EM_MS = 300;

export function Carregando({ texto }: { texto: string }) {
  const [demorou, setDemorou] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setDemorou(true), DEMORA_EM_MS);
    return () => clearTimeout(espera);
  }, []);
  if (!demorou) return null;
  return (
    <Texto role="status" cor={cores.suave}>
      {texto}
    </Texto>
  );
}
