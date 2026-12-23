// O app da equipe só existe na web.
export const Platform = { OS: "web", select: (opcoes) => opcoes.web ?? opcoes.default };
