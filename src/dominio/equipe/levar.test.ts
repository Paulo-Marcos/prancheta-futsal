import { criarTatica } from "../tatica/criar";
import type { Tatica } from "../tatica/tatica";
import { criarTreino, type Treino } from "../treino/treino";
import { listarOQueLevar, planejarEnvios, type DaEquipe, type DoCelular } from "./levar";

const HOJE = "2027-01-10";
const tatica = (id: string, nome = id): Tatica =>
  criarTatica({ id, nome, tipo: "Rotação", formacao: "3-1" });
const treino = (id: string, citadas: string[] = [], dia = "2027-01-12"): Treino => ({
  ...criarTreino({ id, dia }),
  foco: id,
  local: "Ginásio",
  roteiro: citadas.map((citada, i) => ({
    id: `item-${i}`,
    tipo: "tatica",
    minutos: 10,
    tatica: { id: citada, nome: citada },
    variante: { id: "variante-1", nome: "Principal" },
  })),
});
const celular = (mudanca: Partial<DoCelular>): DoCelular => ({
  taticas: [],
  arquivadas: new Set(),
  treinos: [],
  ...mudanca,
});
const equipe = (mudanca: Partial<DaEquipe> = {}): DaEquipe => ({
  taticas: [],
  treinos: [],
  levadas: new Set(),
  ids: new Set([...(mudanca.taticas ?? []), ...(mudanca.treinos ?? [])].map(({ id }) => id)),
  ...mudanca,
});
const marcar = (taticas: string[], treinos: string[] = []) => ({
  taticas: new Set(taticas),
  treinos: new Set(treinos),
});
const sortear = () => "novo";
const irem = (...args: Parameters<typeof planejarEnvios>) =>
  planejarEnvios(...args).map(({ de, registro }) => `${de}→${registro.id}`);

describe("o que se oferece", () => {
  it("não oferece o que a equipe já tem igual, mesmo com outro id", () => {
    const doCelular = celular({
      taticas: [tatica("a", "Igual"), tatica("b")],
      treinos: [treino("t", ["a"]), treino("u")],
    });
    const la: Tatica = { ...tatica("x", "Igual"), origem: "a" };
    // A citação guarda o nome que a tática tinha quando entrou no treino.
    const [citacao] = treino("t", ["a"]).roteiro;
    const roteiro = [{ ...citacao, tatica: { id: "x", nome: "a" } }] as Treino["roteiro"];
    const daEquipe = equipe({ taticas: [la], treinos: [{ ...treino("z"), foco: "t", roteiro }] });
    const lista = listarOQueLevar({ doCelular, daEquipe }, HOJE);
    expect(lista.map(({ id }) => id)).toEqual(["b", "u"]);
  });

  it("diz quando a equipe tem outra versão, e quando apagou", () => {
    const doCelular = celular({ taticas: [tatica("a"), tatica("b"), tatica("c")] });
    const daEquipe = equipe({ taticas: [tatica("a", "Mudada")], levadas: new Set(["a", "b"]) });
    expect(listarOQueLevar({ doCelular, daEquipe }, HOJE).map(({ aviso }) => aviso)).toEqual([
      "outra versão",
      "apagada",
      null,
    ]);
  });

  it("a arquivada não aparece, mas vai com o treino que a cita e conta nele", () => {
    const doCelular = celular({
      taticas: [tatica("a")],
      arquivadas: new Set(["a"]),
      treinos: [treino("t", ["a", "a", "exemplo"])],
    });
    const lista = listarOQueLevar({ doCelular, daEquipe: equipe() }, HOJE);
    expect(lista).toEqual([expect.objectContaining({ id: "t", leva: 1 })]);
  });

  it("os treinos que vêm antes, do mais perto; os que passaram depois, do mais novo", () => {
    const dias = ["2027-01-20", "2027-01-01", HOJE, "2027-01-05"];
    const doCelular = celular({ treinos: dias.map((dia) => treino(dia, [], dia)) });
    const lista = listarOQueLevar({ doCelular, daEquipe: equipe() }, HOJE);
    expect(lista.map(({ id }) => id)).toEqual([HOJE, "2027-01-20", "2027-01-05", "2027-01-01"]);
    expect(lista.map((item) => item.tipo === "treino" && item.passou)).toEqual([
      false,
      false,
      true,
      true,
    ]);
  });
});

describe("o que vai", () => {
  it("só o marcado e o que o treino cita, as táticas antes", () => {
    const onde = {
      doCelular: celular({
        taticas: [tatica("a"), tatica("b"), tatica("c")],
        treinos: [treino("t", ["b"]), treino("u")],
      }),
      daEquipe: equipe(),
    };
    expect(irem(onde, marcar(["a"], ["t"]), sortear)).toEqual(["a→a", "b→b", "t→t"]);
  });

  it("a que tem vídeo vai sem ele e diz isso, também de carona num treino", () => {
    const comVideo = { ...tatica("a"), videos: [{ url: "https://youtu.be/a" }] };
    const onde = {
      doCelular: celular({ taticas: [comVideo, tatica("b")], treinos: [treino("t", ["a"])] }),
      daEquipe: equipe(),
    };
    const [a, b] = planejarEnvios(onde, marcar(["b"], ["t"]), sortear);
    expect(a).toMatchObject({ de: "a", ficamVideos: true });
    expect(a!.registro).not.toHaveProperty("videos");
    expect(b).not.toHaveProperty("ficamVideos");
  });

  it("nunca vai por cima: id ocupado ganha outro, e o treino levado aponta para ele", () => {
    const onde = {
      doCelular: celular({ taticas: [tatica("a", "Minha")], treinos: [treino("t", ["a"])] }),
      daEquipe: equipe({ taticas: [tatica("a", "Da equipe")] }),
    };
    const envios = planejarEnvios(onde, marcar([], ["t"]), sortear);
    expect(envios.map(({ registro }) => registro.id)).toEqual(["novo", "t"]);
    expect((envios[1]!.registro as Treino).roteiro[0]).toMatchObject({ tatica: { id: "novo" } });
  });

  it("o id de uma que este app não consegue ler também está ocupado", () => {
    const onde = {
      doCelular: celular({ taticas: [tatica("a")] }),
      daEquipe: equipe({ ids: new Set(["a"]) }),
    };
    expect(irem(onde, marcar(["a"]), sortear)).toEqual(["a→novo"]);
  });

  it("a que a equipe apagou não volta de carona num treino", () => {
    const onde = {
      doCelular: celular({ taticas: [tatica("a")], treinos: [treino("t", ["a"])] }),
      daEquipe: equipe({ levadas: new Set(["a"]) }),
    };
    expect(irem(onde, marcar([], ["t"]), sortear)).toEqual(["t→t"]);
    expect(irem(onde, marcar(["a"], ["t"]), sortear)).toEqual(["a→a", "t→t"]);
  });

  it("o que já chegou lá não vai de novo, e o treino passa a apontar para a que está lá", () => {
    const onde = {
      doCelular: celular({ taticas: [tatica("a", "Igual")], treinos: [treino("t", ["a"])] }),
      daEquipe: equipe({ taticas: [tatica("x", "Igual")] }),
    };
    const envios = planejarEnvios(onde, marcar(["a"], ["t"]), sortear);
    expect(envios.map(({ de }) => de)).toEqual(["t"]);
    expect((envios[0]!.registro as Treino).roteiro[0]).toMatchObject({ tatica: { id: "x" } });
  });
});
