import { Platform } from "react-native";
import { guardar, ler } from "./memoria";

const CHAVE = "prancheta:convite-de-instalar";
/** Com o armazenamento bloqueado, ao menos não insiste até a página ser recarregada. */
let dispensadoNestaVisita = false;

/** Só vale convidar quem está no navegador e ainda não dispensou o convite neste aparelho. */
export async function cabeConvidarParaInstalar(): Promise<boolean> {
  return !abertoComoApp() && !dispensadoNestaVisita && (await ler(CHAVE)) === null;
}

export async function dispensarConviteDeInstalar(): Promise<void> {
  dispensadoNestaVisita = !(await guardar(CHAVE, "dispensado"));
}

function abertoComoApp(): boolean {
  if (Platform.OS !== "web") return true;
  // O Safari do iPhone avisa por um campo próprio, fora do padrão.
  const noIphone = "standalone" in navigator && navigator.standalone === true;
  return noIphone || window.matchMedia("(display-mode: standalone)").matches;
}
