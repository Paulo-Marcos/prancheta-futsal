import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import { CampoDeTexto } from "./CampoDeTexto";

const LIMITE = 60;
const escrever = (letras: number) => "Saída de pressão ".repeat(10).slice(0, letras - 1) + "s";

function Campo({ inicial }: { inicial: string }) {
  const [valor, setValor] = useState(inicial);
  return <CampoDeTexto rotulo="Nome" value={valor} onChangeText={setValor} maxLength={LIMITE} />;
}

async function abrir(inicial: string) {
  await render(<Campo inicial={inicial} />);
  const ler = () => screen.getByLabelText("Nome").props.value as string;
  return {
    ler,
    digitar: (texto: string) => fireEvent.changeText(screen.getByLabelText("Nome"), texto),
  };
}

describe.each([68, 75])(
  "com um nome de antes, de %i letras, e o campo indo só até 60",
  (letras) => {
    const antigo = escrever(letras);

    it("apagar uma letra no meio tira só ela", async () => {
      const { ler, digitar } = await abrir(antigo);
      const semUma = antigo.slice(0, 20) + antigo.slice(21);
      await digitar(semUma);
      expect(ler()).toBe(semUma);
      expect(ler()).toHaveLength(letras - 1);
    });

    it("colar por cima de um trecho, sem crescer, fica inteiro", async () => {
      const { ler, digitar } = await abrir(antigo);
      const trocado = antigo.slice(0, 10) + "CANTO" + antigo.slice(15);
      await digitar(trocado);
      expect(ler()).toBe(trocado);
    });

    it("o navegador deixa trocar um trecho por outro do mesmo tamanho", async () => {
      await abrir(antigo);
      expect(screen.getByLabelText("Nome")).toHaveProp("maxLength", letras);
    });

    it("não cresce mais do que já era", async () => {
      const { ler, digitar } = await abrir(antigo);
      await digitar(antigo + " e mais isto");
      expect(ler()).toBe(antigo);
    });
  },
);

it("o nome que cabe continua parando no limite", async () => {
  const { ler, digitar } = await abrir("Saída");
  await digitar(escrever(75));
  expect(ler()).toHaveLength(LIMITE);
});
