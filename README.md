# Prancheta

[![CI](https://github.com/Paulo-Marcos/prancheta-futsal/actions/workflows/ci.yml/badge.svg)](https://github.com/Paulo-Marcos/prancheta-futsal/actions/workflows/ci.yml)

Repositório visual de táticas de futsal para a equipe inteira aprender junta. O técnico desenha a
jogada na quadra, cria variantes e marca no calendário quando vai treinar; o atleta entra com o
Google, vê a jogada passo a passo e testa se sabe para onde ir.

**Situação:** em construção. Aprender, Treinar e o editor funcionam, com as táticas guardadas no próprio aparelho.

**Abrir o app:** <https://paulo-marcos.github.io/prancheta-futsal/>. Cada mudança na `main` com CI verde atualiza esse
endereço.

## Documentação

- [Especificação](docs/especificacao.md): o que a primeira entrega faz e o que fica para depois.
- [Catálogo de exemplos](docs/catalogo.md): as regras do jogo que as táticas de exemplo seguem.
- [Decisões de arquitetura](docs/adr/): por que Expo, Supabase e desenho em JSON.
- [Execução](docs/execucao.md): como o trabalho é dividido entre controlador e executores.
- [AGENTS.md](AGENTS.md): regras para quem escreve código aqui, pessoa ou agente.

## Desenvolvimento

Requer Node 22.18 ou mais novo: um teste importa TypeScript direto.

```bash
npm install
npm run portao   # tipos, lint, formatação e testes: o mesmo que o CI roda
```

Sem mais nada, o app abre sem a aba Equipe. Para ligá-la, veja [`.env.example`](.env.example) e o
[ADR 0008](docs/adr/0008-entrar-com-o-google.md).
