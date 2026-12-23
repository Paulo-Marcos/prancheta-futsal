/**
 * Sobe a cada gravação deste app, das táticas, dos treinos e da própria equipe. A leitura que começou antes
 * dela traria de volta o que já mudou, e a equipe recém-criada pareceria uma em que a pessoa não está mais.
 * Fica à parte porque a aba Equipe e o pacote das táticas contam juntos. Outra aba não sabe desta conta.
 */
let gravacoes = 0;
export const contarGravacao = (): void => void gravacoes++;
export const lerGravacoes = (): number => gravacoes;
