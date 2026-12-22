/**
 * As telas da equipe e o que elas usam para falar com o banco chegam só quando alguém as abre: ninguém
 * paga por elas na abertura do app.
 *
 * Os dois valores são lidos aqui, por extenso, porque é assim que o empacotador os vê: sem eles, este
 * `import` nem é escrito, e a exportação sai sem esse código. E o `import` é um só para as duas rotas:
 * com um em cada, o que elas dividem iria para o arquivo que toda página carrega.
 */
export const buscarTelas =
  process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? () => import("./telas")
    : null;

export type Telas = typeof import("./telas");
