import {
  alternarBloqueio,
  abrirPasso,
  escreverTexto,
  moverPeca,
  passarBola,
} from "../jogada/edicao";
import { temMarcadores } from "../jogada/formacoes";
import type { Desenho } from "../jogada/jogada";
import { escolherCapa, JANELA_DA_CAPA } from "./capa";
import {
  acharPassoPerdido,
  arrematar,
  copiarTatica,
  criarTatica,
  semPassosEmBranco,
  criarVariante,
  trocarDesenho,
} from "./criar";
import { lerTatica } from "./lerTatica";
import type { Tatica } from "./tatica";

const nova = criarTatica({ id: "a", nome: "Saída", tipo: "Rotação", formacao: "3-1" });
const mudar = (tatica: Tatica, como: (desenho: Desenho) => Desenho) =>
  trocarDesenho(tatica, tatica.variantes[0].id, como(tatica.variantes[0].desenho));
const comPassos = mudar(nova, (desenho) =>
  moverPeca(abrirPasso(moverPeca(abrirPasso(desenho), 1, "F", [6, 12])), 2, "D", [12, 8]),
);
const guardada = (tatica: Tatica) => JSON.parse(JSON.stringify(tatica));

describe("criar tática", () => {
  it("começa na formação, com marcadores e uma variante", () => {
    expect(nova).toMatchObject({ nome: "Saída", tipo: "Rotação", sistema: "3-1" });
    expect(nova.variantes).toHaveLength(1);
    expect(nova.variantes[0].desenho.passos).toEqual([]);
    expect(temMarcadores(nova.variantes[0].desenho)).toBe(true);
    expect(lerTatica(guardada(nova))).toEqual(nova);
  });

  it("não chama bola parada de sistema", () => {
    const { sistema } = criarTatica({ ...nova, formacao: "Escanteio" });
    expect(sistema).toBeUndefined();
  });

  it("copia sem mexer na original, com o nome dado ou um que diga que é cópia", () => {
    const antes = JSON.stringify(comPassos);
    const copia = copiarTatica(comPassos, { id: "b", nome: "" });
    expect(copia).toEqual({ ...comPassos, id: "b", nome: "Saída (cópia)" });
    expect(copiarTatica(comPassos, { id: "b", nome: "Minha" }).nome).toBe("Minha");
    mudar(copia, (desenho) => moverPeca(desenho, 1, "P", [1, 1]));
    expect(JSON.stringify(comPassos)).toBe(antes);
  });
});

it("copia também a orientação e os vídeos", () => {
  const completa = { ...comPassos, texto: "Calma.", videos: [{ url: "https://youtu.be/a" }] };
  expect(copiarTatica(completa, { id: "b", nome: "B" })).toEqual({
    ...completa,
    id: "b",
    nome: "B",
  });
});

describe("criar variante", () => {
  const pedido = { de: "variante-1", passo: 1, nome: "Fundo", quandoUsar: "Use quando fecha." };

  it("repete a jogada só até o passo pedido", () => {
    const { tatica, id } = criarVariante(comPassos, pedido);
    const criada = tatica.variantes.find((variante) => variante.id === id)!;
    expect(criada).toMatchObject({ nome: "Fundo", quandoUsar: "Use quando fecha." });
    expect(criada.desenho.passos).toEqual(comPassos.variantes[0].desenho.passos.slice(0, 1));
    expect(tatica.variantes[0]).toBe(comPassos.variantes[0]);
  });

  it("mudar a variante não muda a principal", () => {
    const { tatica, id } = criarVariante(comPassos, pedido);
    const { desenho } = tatica.variantes[1]!;
    const depois = trocarDesenho(tatica, id, moverPeca(desenho, 1, "F", [2, 2]));
    expect(depois.variantes[0]).toEqual(comPassos.variantes[0]);
    expect(depois.variantes[1]!.desenho.passos[0]!.movimentos.F).toEqual({ ate: [2, 2] });
  });

  it("nunca repete o id", () => {
    const uma = criarVariante(comPassos, pedido).tatica;
    const semAPrimeira = { ...uma, variantes: [uma.variantes[1]!] as const };
    expect(criarVariante(semAPrimeira, { ...pedido, de: "variante-2" }).id).toBe("variante-3");
  });
});

describe("arrematar para gravar", () => {
  it("tira passo vazio de todas as variantes", () => {
    const { tatica } = criarVariante(mudar(comPassos, abrirPasso), {
      de: "variante-1",
      passo: 3,
      nome: "B",
      quandoUsar: "",
    });
    const passos = arrematar(tatica).variantes.map(({ desenho }) => desenho.passos.length);
    expect(passos).toEqual([2, 2]);
  });

  it("aponta o passo vazio que levaria um texto ou um bloqueio embora", () => {
    const vazio = mudar(comPassos, abrirPasso);
    expect(acharPassoPerdido(vazio)).toBeNull();
    const escrito = mudar(vazio, (desenho) => escreverTexto(desenho, 3, "Finaliza."));
    expect(acharPassoPerdido(escrito)).toEqual({
      varianteId: "variante-1",
      passo: 3,
      so: "texto",
    });
    const bloqueado = mudar(vazio, (desenho) => alternarBloqueio(desenho, 3, "D"));
    expect(acharPassoPerdido(bloqueado)).toMatchObject({ passo: 3, so: "bloqueio" });
    expect(semPassosEmBranco(vazio)).toEqual(comPassos);
    expect(semPassosEmBranco(escrito)).toEqual(escrito);
    expect(semPassosEmBranco(bloqueado)).toEqual(bloqueado);
  });
});

describe("capa", () => {
  it("mostra o primeiro passo com a bola dentro", () => {
    const desenho = passarBola(abrirPasso(nova.variantes[0].desenho), 1, "D");
    const { passo, canto } = escolherCapa(desenho);
    expect(passo).toBe(1);
    expect(canto[0]).toBeLessThan(17.3);
    expect(canto[0] + JANELA_DA_CAPA.largura).toBeCloseTo(21.2);
    expect(escolherCapa(nova.variantes[0].desenho).passo).toBe(0);
  });
});

describe("ler tática de fora", () => {
  const comVariante = (mudanca: object) => ({
    ...nova,
    variantes: [{ ...nova.variantes[0], ...mudanca }],
  });

  it("aceita um tipo que a pessoa criou", () => {
    const propria = { ...nova, tipo: "Contra-ataque" };
    expect(lerTatica(propria)).toBe(propria);
  });

  it.each<[string, unknown, string]>([
    ["nada", null, "não é um objeto"],
    ["sem nome", { ...nova, nome: " " }, "id e nome"],
    ["sem tipo", { ...nova, tipo: undefined }, "O tipo é um texto"],
    ["tipo em branco", { ...nova, tipo: " " }, "O tipo é um texto"],
    ["tipo com espaço sobrando", { ...nova, tipo: "Contra  ataque" }, "O tipo é um texto"],
    ["tipo comprido", { ...nova, tipo: "a".repeat(41) }, "O tipo é um texto"],
    ["texto que não é texto", { ...nova, texto: 3 }, "são texto"],
    ["sem capa", { ...nova, capa: { passo: 1 } }, "capa"],
    ["sem variante", { ...nova, variantes: [] }, "pelo menos uma variante"],
    ["variante sem nome", comVariante({ nome: undefined }), "id e nome"],
    ["variante sem quando usar", comVariante({ quandoUsar: null }), "quando usar"],
    ["desenho quebrado", comVariante({ desenho: { versao: 1 } }), "início e passos"],
    [
      "variantes gêmeas",
      { ...nova, variantes: [nova.variantes[0], nova.variantes[0]] },
      "mesmo id",
    ],
  ])("recusa %s", (_, valor, mensagem) => {
    expect(() => lerTatica(valor)).toThrow(mensagem);
  });
});
