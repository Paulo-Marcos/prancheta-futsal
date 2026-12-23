import { Aviso } from "@/compartilhado/controles/Aviso";

/** Há uma equipe neste celular, e o código que a abre não chegou. */
export function FaltouParteDoApp({ aoTentar }: { aoTentar: () => void }) {
  return (
    <Aviso
      icone="semSinal"
      titulo="A equipe não abriu"
      texto="Faltou baixar uma parte do app. Confira o sinal e tente de novo. Se continuar assim, feche o app e abra outra vez. Nada seu foi perdido."
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar }}
    />
  );
}
