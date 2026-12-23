/**
 * O que só serve a quem tem equipe chega num pacote só, por este `import` só: o que dois pacotes dividem
 * vai para o arquivo que toda página carrega. Mora aqui porque as telas de levar vão nele, e só uma
 * feature pode juntá-las ao que está em `compartilhado` e `infraestrutura`.
 */
export const buscarDaEquipe = () => import("./daEquipe");
