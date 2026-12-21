# Banco

Postgres do Supabase, schema `prancheta`. A permissão mora aqui; a tela só evita oferecer o que
seria negado. Quem pode o quê: [especificação](../docs/especificacao.md).

## Regras

- Schema só muda por migração nova em `migrations/`. Migração publicada não se edita.
- Tabela nova nasce com RLS, concessão coluna a coluna e teste de quem **não** pode.
- Os testes ficam em `tests/banco/` e rodam no `npm test`, com as migrações reais num Postgres em
  memória (PGlite, a mesma versão 17 do Supabase).

## Ao ligar num projeto do Supabase

1. Em _Project Settings → API_, inclua `prancheta` em _Exposed schemas_. Sem isso a API não o
   enxerga.
2. Em _Authentication_, deixe só o Google: desligue o cadastro por e-mail e o login anônimo. Com
   qualquer um deles ligado, cria-se conta à vontade, sem passar pelo Google.

**Antes de dividir o projeto com outro app, reveja `excluir_conta()`.** Ela apaga o login em
`auth.users`, que é um só por projeto: a conta sumiria dos dois apps.

## O que o app chama

Leitura e escrita comuns vão direto nas tabelas. O que mexe em papel passa por função:

| Função                                                            | Devolve           |
| ----------------------------------------------------------------- | ----------------- |
| `criar_equipe(p_nome)`                                            | id da equipe      |
| `criar_convite(p_equipe, p_papel, p_expira_em, p_maximo_de_usos)` | token, uma só vez |
| `aceitar_convite(p_token)`                                        | id da equipe      |
| `mudar_papel(p_equipe, p_pessoa, p_papel)`                        | nada              |
| `transferir_posse(p_equipe, p_novo_dono)`                         | nada              |
| `excluir_conta()`                                                 | nada              |

- Convite vale no máximo 30 dias e 50 usos. O prazo conta pelo relógio do banco: para oferecer "30
  dias", envie alguns minutos a menos.
- Rebaixar alguém ou transferir a posse revoga os links de editor da equipe; remover alguém revoga
  todos. Avise na tela que será preciso criar outros. Quem sai por conta própria não revoga nada.
- Em `convite`, peça as colunas pelo nome: `select *` é recusado por causa de `token_hash`.
- Atualizar ou apagar o que não se pode **não dá erro**: volta com zero linhas. Confira o retorno.
- Áudio: envie o arquivo para o bucket `prancheta-audio` em `<equipe>/<arquivo>` e depois grave a
  linha em `audio` com o mesmo caminho. Apagar a linha não apaga o arquivo, e depois de excluir a
  equipe ninguém dela alcança mais os arquivos: apague-os antes.

## Erros que a tela explica

Chegam no campo `message`.

| Código                    | Quando                                                                 |
| ------------------------- | ---------------------------------------------------------------------- |
| `convite_invalido`        | O token não existe                                                     |
| `convite_revogado`        | Alguém da equipe cancelou o link                                       |
| `convite_vencido`         | Passou da validade, ou foi criado com validade no passado              |
| `convite_acima_do_limite` | Foi criado com validade ou usos acima do teto                          |
| `convite_esgotado`        | Todos os usos foram gastos                                             |
| `transfira_a_posse`       | O dono tentou sair, se rebaixar, apagar a conta ou dar o papel de dono |
| `pessoa_fora_da_equipe`   | A pessoa não é membro                                                  |
| `sem_permissao`           | O papel não permite                                                    |
