import { renderRouter, screen } from "expo-router/testing-library";
import * as configuracao from "@/infraestrutura/equipe/configuracao";

/** Sem os dois valores do banco, a equipe não existe no app: nem aba, nem endereço. */

const CODIGO = "0123456789abcdef".repeat(4);

it("os testes rodam como a exportação sem os valores", () => {
  expect(configuracao.EQUIPE_LIGADA).toBe(false);
});

it("não há aba Equipe em Táticas nem em Treinos", async () => {
  for (const initialUrl of ["/", "/treinos"]) {
    await renderRouter("./app", { initialUrl });
    expect(screen.getAllByText("Treinos").length).toBeGreaterThan(0);
    expect(screen.queryByText("Equipe")).toBeNull();
    await screen.unmount();
  }
});

it.each(["/equipe", "/convite", `/convite#${CODIGO}`, `/convite%23${CODIGO}`])(
  "%s mostra a tela de não encontrada",
  async (initialUrl) => {
    await renderRouter("./app", { initialUrl });
    expect(screen.getByText("Esta tática não está aqui")).toBeOnTheScreen();
    expect(screen.queryByText(/Google|convite|Equipe/)).toBeNull();
  },
);
