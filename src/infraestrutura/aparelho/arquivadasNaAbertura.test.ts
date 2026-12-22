import { ESCONDER_ARQUIVADAS, mostrarOsCartoes } from "./arquivadasNaAbertura";

type Estilo = { id: string; textContent: string; remove: () => void };

/** Roda o texto como o navegador rodaria, com o que ele usa de lá. Devolve os estilos que ficaram. */
function abrirPagina(guardado: Record<string, string> | null) {
  const estilos: Estilo[] = [];
  const pagina = {
    createElement: (): Estilo => {
      const estilo = { id: "", textContent: "", remove: () => void estilos.splice(0) };
      return estilo;
    },
    getElementById: (id: string) => estilos.find((estilo) => estilo.id === id) ?? null,
    head: { appendChild: (estilo: Estilo) => estilos.push(estilo) },
  };
  Object.assign(globalThis, { document: pagina });
  new Function("localStorage", "document", ESCONDER_ARQUIVADAS)(guardado, pagina);
  return estilos;
}

afterEach(() => Reflect.deleteProperty(globalThis, "document"));

it("esconde só o cartão das arquivadas, até o app ler o aparelho", () => {
  const estilos = abrirPagina({
    "prancheta:arquivada:diagonal": "1",
    "prancheta:arquivada:oito-por-tras": "1",
    "prancheta:estudo:lateral-com-paralela": "1",
  });
  expect(estilos.map(({ textContent }) => textContent)).toEqual([
    'a[href$="/tatica/diagonal"],a[href$="/tatica/oito-por-tras"]{display:none!important}',
  ]);
  mostrarOsCartoes();
  expect(estilos).toEqual([]);
});

it("sem nenhuma arquivada não põe nada, e com o aparelho fechado não quebra a página", () => {
  expect(abrirPagina({ "prancheta:estudo:diagonal": "1" })).toEqual([]);
  expect(abrirPagina(null)).toEqual([]);
});

it("um id com aspas, chave ou marcação continua dentro do texto do seletor", () => {
  const id = 'x"]{}body{display:none}</style><script>alert(1)</script>\\"a[href="';
  const [estilo] = abrirPagina({ [`prancheta:arquivada:${id}`]: "1" });
  const semTextos = estilo!.textContent.replace(/"(?:\\.|[^"\\])*"/g, "TEXTO");
  expect(semTextos).toBe("a[href$=TEXTO]{display:none!important}");
});

it("no app nativo não há página para mexer", () => {
  expect(() => mostrarOsCartoes()).not.toThrow();
});
