import { mostrarOLugar } from "./mostrarOLugar";
import { esconderOQueNaoEDaEquipe } from "./naAbertura";

const BASE = "/prancheta-futsal";
const CARTOES = 'a[href*="/tatica/"]';
const CRIAR = '[aria-label="Criar tática"],[aria-label="Marcar treino"]';
type Estilo = { id: string; textContent: string; remove: () => void };

/** Roda o texto como o navegador rodaria. Devolve os estilos que ficaram na página. */
function abrirPagina(guardado: Record<string, string> | null, rota = "/") {
  const estilos: Estilo[] = [];
  const pagina = {
    createElement: (): Estilo => ({
      id: "",
      textContent: "",
      remove: () => void estilos.splice(0),
    }),
    getElementById: (id: string) => estilos.find((estilo) => estilo.id === id) ?? null,
    head: { appendChild: (estilo: Estilo) => estilos.push(estilo) },
  };
  Object.assign(globalThis, { document: pagina });
  const aparelho = guardado && { getItem: (chave: string) => guardado[chave] ?? null };
  const rodar = new Function(
    "localStorage",
    "document",
    "location",
    esconderOQueNaoEDaEquipe(BASE),
  );
  rodar(aparelho, pagina, { pathname: BASE + rota });
  return estilos;
}
const emEquipes = (...papeis: string[]) => ({
  "prancheta:equipe:minhas": JSON.stringify({
    equipes: papeis.map((meuPapel) => ({ id: meuPapel, meuPapel })),
  }),
});

afterEach(() => Reflect.deleteProperty(globalThis, "document"));

it("em Táticas da equipe esconde os exemplos, e do atleta também o de criar", () => {
  expect(abrirPagina(emEquipes("dono"))[0]!.textContent).toBe(`${CARTOES}{display:none!important}`);
  const doAtleta = abrirPagina(emEquipes("atleta"));
  expect(doAtleta[0]!.textContent).toBe(`${CARTOES},${CRIAR}{display:none!important}`);
  mostrarOLugar();
  expect(doAtleta).toEqual([]);
});

it("o que é do tutorial também espera a lista da equipe: ela pode não ter lugar para ele", () => {
  for (const papel of ["dono", "atleta"]) {
    const estilos = abrirPagina(emEquipes(papel));
    expect(estilos[1]!.textContent).toBe(
      '#cartao-do-tutorial,a[href*="/como-usar"]{display:none!important}',
    );
    mostrarOLugar();
    expect(estilos).toEqual([]);
    expect(document.getElementById(estilos[1]?.id ?? "")).toBeNull();
  }
});

it("vale o papel na equipe em que a pessoa está", () => {
  const guardado = { ...emEquipes("dono", "atleta"), "prancheta:equipe:escolhida": "atleta" };
  expect(abrirPagina(guardado)[0]!.textContent).toContain(CRIAR);
});

it("em Treinos só o atleta perde o de marcar, e o link de uma tática continua", () => {
  expect(abrirPagina(emEquipes("dono"), "/treinos")).toEqual([]);
  expect(abrirPagina(emEquipes("atleta"), "/treinos/")[0]!.textContent).toBe(
    `${CRIAR}{display:none!important}`,
  );
});

it.each(["/tatica/a1/detalhes", "/treinos/t1", "/recebida"])(
  "em %s nada se esconde: a seta de volta também é um link para a tática",
  (rota) => {
    expect(abrirPagina(emEquipes("atleta"), rota)).toEqual([]);
  },
);

it("sem equipe, em Só neste celular ou com o aparelho fechado, a página é a de antes", () => {
  expect(abrirPagina({})).toEqual([]);
  expect(abrirPagina(emEquipes())).toEqual([]);
  const noCelular = { ...emEquipes("dono"), "prancheta:equipe:no-celular": "sim" };
  expect(abrirPagina(noCelular)).toEqual([]);
  expect(abrirPagina(null)).toEqual([]);
});
