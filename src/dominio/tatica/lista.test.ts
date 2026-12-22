import { criarTatica } from "./criar";
import { mostrarTipo, procurarNaLista, tipoMostrado, type Mostrar } from "./lista";

const tatica = (id: string, nome: string, tipo: string) =>
  criarTatica({ id, nome, tipo, formacao: "3-1" });
const taticas = [
  tatica("a", "Escanteio curto", "Bola parada ofensiva"),
  tatica("b", "Oito por trás", "Rotação"),
  tatica("c", "Escanteio longo", "Bola parada ofensiva"),
  tatica("d", "Escanteio antigo", "Rotação"),
];
const marcas = { estudadas: new Set(["a", "d", "sumiu"]), arquivadas: new Set(["d"]) };
const achar = (mostrar: Mostrar, busca = "") =>
  procurarNaLista(taticas, marcas, { busca, mostrar }).map(({ id }) => id);

it.each<[Mostrar, string[]]>([
  ["todas", ["a", "b", "c"]],
  ["falta estudar", ["b", "c"]],
  ["estudadas", ["a"]],
  [mostrarTipo("Rotação"), ["b"]],
  ["arquivadas", ["d"]],
])("%s mostra só o que é dela", (mostrar, ids) => {
  expect(achar(mostrar)).toEqual(ids);
});

it("a busca vale junto com a escolha", () => {
  expect(achar("falta estudar", "escanteio")).toEqual(["c"]);
  expect(achar("estudadas", "oito")).toEqual([]);
  expect(achar("todas", "antigo")).toEqual([]);
  expect(achar("arquivadas", "antigo")).toEqual(["d"]);
});

it("um tipo criado com o nome de uma escolha continua sendo tipo", () => {
  const escolha = mostrarTipo("estudadas");
  expect(tipoMostrado(escolha)).toBe("estudadas");
  expect(achar(escolha)).toEqual([]);
  expect(tipoMostrado("estudadas")).toBeNull();
});
