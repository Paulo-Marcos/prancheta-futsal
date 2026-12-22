# 0006: As marcas da pessoa ficam fora da tática

**Situação:** aceita em 22/12/2026.

**Decisão.** O que a pessoa marca numa tática fica no aparelho, em chave própria, e nunca dentro dela. A chave
existir é a marca; o valor é a hora em que foi feita, e quem lê não depende dele.

| Marca      | Chave                      | No banco                                                       |
| ---------- | -------------------------- | -------------------------------------------------------------- |
| Já estudei | `prancheta:estudo:<id>`    | Uma linha em `prancheta.estudo`, por pessoa: a linha é a marca |
| Arquivada  | `prancheta:arquivada:<id>` | A coluna `arquivada_em` de `prancheta.tatica`, para a equipe   |

Só se apaga a tática da pessoa que nenhum treino usa, nem cancelado. Se algum treino não abre, não há como saber, e
só se arquiva. Apagar tira a tática primeiro e as marcas dela depois: uma marca que sobre sozinha não aparece em
lugar nenhum.

O banco desta tabela está em [supabase/](../../supabase/README.md) e ainda não foi aplicado em nenhum projeto.

**Por quê.**

- A tática de exemplo não está guardada no aparelho, e também se marca.
- O formato da tática não muda: o que já está guardado abre igual, e link, cópia e edição não levam a marca.
- Uma chave por marca: duas abas marcando ao mesmo tempo não apagam uma o que a outra fez.

**Consequências.**

- O app de antes destas chaves não as lê, porque só varre `prancheta:tatica:`, `prancheta:tipo:` e
  `prancheta:treino:`. Ele mostra tudo sem marca e não estraga nada.
- Uma edição aberta em outra aba, se for salva depois, traz de volta a tática apagada.
- Treino em rascunho em outra aba, ainda não salvo, não conta como uso. Se for salvo depois, a tática apagada
  aparece no roteiro como "Indisponível".
- No banco, só dono e editor apagam, por `apagar_tatica`, e é ele que confere se a tática está em algum roteiro.
- Arquivar passa a valer para a equipe toda, e não só para quem arquivou.
- Na equipe, estudo e arquivada vêm do banco ([ADR 0009](0009-taticas-da-equipe-no-aparelho.md)). As marcas destas
  chaves continuam valendo só em "Só neste celular", e não sobem.
