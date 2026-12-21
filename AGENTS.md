# AGENTS.md

Fonte única de instruções para agentes de IA neste repositório. O detalhe mora em `docs/`.

## O projeto

App de táticas de futsal (web instalável, Android e iPhone no mesmo código). Expo + TypeScript no
app, Supabase (Postgres, login Google, arquivos) atrás. O que ele faz: [docs/especificacao.md](docs/especificacao.md).

## Design antes do código

**Nenhum componente visual é codificado antes de existir no Claude Design.** O link do canvas está em
[docs/design.md](docs/design.md). O executor lê o desenho, implementa igual e compara na tela. Falta
um estado ou componente no canvas? Peça ao controlador; não invente no código.

## Camadas

```
app/ (rotas)  →  src/features/  →  src/compartilhado/ e src/infraestrutura/  →  src/dominio/
```

- `src/dominio/`: TypeScript puro. Sem React, Expo, Supabase, relógio ou rede.
- `src/features/<nome>/`: uma por assunto; não importa outra feature. Quem compõe é `app/`.
- `src/infraestrutura/`: único lugar que conhece o Supabase.
- O lint reprova a seta invertida. Não contorne a regra: mova o código.

## Vocabulário

Um nome só em código, banco e tela, em português: **equipe**, **membro**, **papel** (dono, editor,
atleta), **tática**, **variante**, **desenho**, **passo**, **treino**, **convite**, **estudo**.
Não use "grupo", "time", "estratégia" nem "jogada" como sinônimos na tela. Função é verbo.

## Regras que não se negociam

- Posição é em **metros da quadra**, nunca em pixels.
- Desenho vindo de fora passa por `lerDesenho` antes de ser usado.
- Permissão mora no banco (RLS). A tela só evita oferecer o que será negado. Tabela nova nasce com
  RLS ligada e teste de quem **não** pode.
- Schema só muda por migração nova em `supabase/migrations/`. Migração publicada não se edita.
- O repositório é público: nada de segredo, dado de equipe ou backup.
- Toda tela que lê dados tem vazio, carregando, erro e sucesso. Alvo de toque de 44 px ou mais.

## Entrega

- Uma branch por tarefa, um PR por branch, commit `<emoji> <tipo>(<área>): <imperativo em português>`,
  um por funcionalidade.
- Todo item do pedido vira teste, e o PR lista _pedido → teste_. Defeito começa pelo teste que falha.
- Antes de cada commit: `npm run portao`.
- Merge automático com CI verde e auditoria aprovada. **Exceção: banco, login e permissão esperam o
  ok do dono.** Quem audita não é quem escreveu.
- Teste existente é contrato: não se afrouxa para passar.

## Skills

| Onde                                          | Principal                                          | Também                                 |
| --------------------------------------------- | -------------------------------------------------- | -------------------------------------- |
| `src/dominio/`                                | `clean-architecture-guardian`, `clean-code-review` | `domain-driven-design`                 |
| `app/`, `src/features/`, `src/compartilhado/` | `react-frontend-engineer`                          | `ux-usability`, `react-best-practices` |
| `supabase/`                                   | `security-audit`                                   | `clean-architecture-guardian`          |
| Texto de tela                                 | `ux-copy`                                          | `ux-usability`                         |
| Commit, auditoria                             | `conventional-commit-gitmoji`, `pr-audit`          | `delivery-report`                      |

A `react-frontend-engineer` mira Vite no navegador: aqui o alvo é React Native, então `View`, `Text`
e `StyleSheet` no lugar de HTML e CSS, e nada de API de navegador fora de `src/infraestrutura/`.
