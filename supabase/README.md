# Banco

Postgres do Supabase, schema `prancheta`. A permissão mora aqui; a tela só evita oferecer o que
seria negado. Quem pode o quê: [especificação](../docs/especificacao.md). Por que os ids vêm do
aparelho e toda gravação leva a revisão: [ADR 0007](../docs/adr/0007-ids-do-aparelho-e-revisao.md).

**Nada disto foi aplicado em projeto nenhum ainda.** Vídeo e áudio ficam para depois, numa migração
própria ([issue 8](https://github.com/Paulo-Marcos/prancheta-futsal/issues/8)).

## Regras

- Schema só muda por migração nova em `migrations/`. Migração publicada não se edita.
- Tabela nova nasce com RLS, concessão coluna a coluna e teste de quem **não** pode.
- Os testes ficam em `tests/banco/` e rodam no `npm test`, com as migrações reais num Postgres em
  memória (PGlite, a mesma versão 17 do Supabase).
- Dois pedidos ao mesmo tempo se testam em `concorrencia.test.mjs`, que sobe o Postgres instalado na
  máquina e o derruba no fim. Sem Postgres instalado o arquivo é pulado; no CI, ele falha.

## Ligar o projeto, do zero

Para quem nunca fez. O nome de um botão pode ter mudado no painel: vale o
mais parecido. **Nenhuma senha ou chave deste passo a passo entra no repositório**, que é público.

### 1. Criar o projeto

1. Entre em [supabase.com](https://supabase.com) e crie um projeto só para o Prancheta, na região de
   São Paulo.
2. Ele pede uma senha do banco. Gere uma e guarde no seu gerenciador de senhas.

### 2. Criar as tabelas

No terminal, na pasta do repositório. O código do projeto é o pedaço de letras do endereço do painel,
depois de `/project/`.

```bash
npx supabase login
npx supabase link --project-ref CODIGO-DO-PROJETO
npx supabase db push --dry-run
npx supabase db push
```

O terceiro só mostra o que vai ser aplicado: têm de aparecer os quatro arquivos de `migrations/`. O
quarto aplica e pede a senha do banco. Não cole os arquivos à mão no painel: o Supabase não
registraria que foram aplicados, e a próxima mudança tentaria criar tudo de novo.

### 3. Deixar o app enxergar o schema

No painel, em _Integrations → Data API → Settings_, inclua `prancheta` em _Exposed schemas_ e salve.
Sem isso, todo pedido do app volta com erro.

> **Não rode os comandos `GRANT ALL` da ajuda do Supabase.**
> A página "Using Custom Schemas" manda dar todas as permissões a `anon` e `authenticated`. Aqui isso
> derruba uma das proteções: qualquer pessoa ganha acesso de escrita que as migrações negam de
> propósito. As permissões certas já vieram no passo 2, e não falta nenhuma. Se já rodou, siga o
> passo 6.

### 4. Pedir ao Google a permissão de login

É o Google que confere a senha da pessoa. Ele precisa saber quem está perguntando.

1. Abra o [Google Cloud Console](https://console.cloud.google.com) e crie um projeto chamado
   "Prancheta".
2. Procure por _Google Auth Platform_ e comece a configuração: nome do app, um e-mail de contato e o
   público **External**, para entrar quem não é da sua empresa.
3. Em _Clients_, crie um cliente do tipo **Web application**:
   - em _Authorized JavaScript origins_, o endereço do site, só até o domínio:
     `https://paulo-marcos.github.io`;
   - em _Authorized redirect URIs_, `https://CODIGO-DO-PROJETO.supabase.co/auth/v1/callback`. O painel
     do Supabase mostra esse endereço pronto para copiar, na tela do passo 5.
4. O Google mostra um **Client ID** e um **Client secret**. Deixe a página aberta.
5. Em _Audience_, enquanto estiver em teste só entra quem você listar. Para a equipe toda entrar,
   publique o app. O Prancheta só pede nome, foto e e-mail.

### 5. Ligar o Google no Supabase

1. Em _Authentication → Sign In / Providers_, abra **Google**, ligue, cole o Client ID e o Client
   secret, e salve.
2. Na mesma tela, **desligue o cadastro por e-mail e o login anônimo**. Com qualquer um deles ligado,
   cria-se conta à vontade, sem passar pelo Google.
3. Em _Authentication → URL Configuration_:
   - em _Site URL_, `https://paulo-marcos.github.io/prancheta-futsal`;
   - em _Redirect URLs_, os dois: `https://paulo-marcos.github.io/prancheta-futsal` e
     `https://paulo-marcos.github.io/prancheta-futsal/**`. Só com o primeiro, o login não volta para
     a tela da equipe nem para a do convite: o Supabase ignora endereço fora da lista.

### 6. Conferir as proteções

Faça isto depois de ligar o projeto, e sempre que alguém mexer em tabela, política ou permissão pelo
painel.

1. No painel, abra o _SQL Editor_, cole o conteúdo de
   [`conferencia/conferir.sql`](conferencia/conferir.sql) e rode.
2. **Nenhuma linha: está certo.** Cada linha é algo `sobrando` ou `faltando`: permissão, tabela sem
   proteção por linha (RLS), política, gatilho, ou função com poder a mais ou a menos.
3. Apareceu alguma? A coluna `como_resolver` diz o que fazer. Quase sempre é rodar
   [`conferencia/consertar.sql`](conferencia/consertar.sql), do mesmo jeito. Ele não mexe em nenhum
   dado. Política ou gatilho que alguém criou ou apagou se resolve com o comando da própria linha.
4. Confira de novo, até não vir nenhuma linha.

A conferência não vê o conteúdo: se alguém editar uma política ou uma função no painel e mantiver o
nome, ela não acusa. Mudança de banco é só por migração.

### 7. A chave que vai para o app

Em _Project Settings → API Keys_ há dois tipos de chave:

| Chave                                    | Onde pode ficar                                                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Publicável** (_publishable_ ou `anon`) | No app, junto com o endereço do projeto. É pública: quem abre o site consegue vê-la, e o que protege os dados são as regras deste banco |
| **Secreta** (_secret_ ou `service_role`) | **Só no painel.** Ela ignora todas as regras: quem a tiver lê e apaga os dados de todas as equipes                                      |

A secreta nunca vai para o repositório, para o app, para o build do site nem para uma conversa com IA.
O Prancheta não precisa dela para nada. Se vazar, troque-a no painel na mesma hora.

### 8. Ligar o app ao banco

É o último passo: até aqui o site continua funcionando sem equipe. **Ele só usa estas variáveis depois
que a entrega do login ([PR 25](https://github.com/Paulo-Marcos/prancheta-futsal/pull/25)) estiver na
`main`.** Criá-las antes não estraga nada, e não muda nada no site.

No GitHub, em _Settings → Secrets and variables → Actions_, aba **Variables**, crie duas:

| Nome                                   | Valor                                                  |
| -------------------------------------- | ------------------------------------------------------ |
| `EXPO_PUBLIC_SUPABASE_URL`             | `https://CODIGO-DO-PROJETO.supabase.co`                |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | a chave **publicável** do passo 7. **Nunca a secreta** |

As duas são públicas e vão dentro do site; por isso ficam em _Variables_, e não em _Secrets_. Com o
login já na `main`, elas entram no site na publicação seguinte.

### 9. Conferir o app

- [ ] Entrar com o Google cria uma linha em `prancheta.perfil`, com nome e foto.
- [ ] Criar equipe, gerar um convite e aceitá-lo com outra conta.
- [ ] Abrir o convite sem ter entrado mostra quem chamou, a equipe e o papel, e entrar com o Google
      volta para ele.
- [ ] `conferir.sql` não devolve nenhuma linha.
- [ ] A chave no app é a publicável.
- [ ] Com uma conta de teste, `excluir_conta()` apaga a linha em _Authentication → Users_.

O painel (_Advisors_) pode avisar que há funções `security definer` ao alcance da API. É de propósito:
cada uma confere a permissão antes de qualquer coisa, e os testes passam todas por dono, editor, atleta,
gente de fora e quem não entrou.

**Antes de dividir o projeto com outro app, reveja `excluir_conta()`.** Ela apaga o login em
`auth.users`, que é um só por projeto: a conta sumiria dos dois apps.

## O que o app chama

| Função                                          | Quem                    | Devolve                                                                      |
| ----------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| `criar_equipe(p_nome)`                          | quem entrou             | id da equipe                                                                 |
| `criar_convite(p_equipe, p_papel, p_expira_em)` | quem pode dar o papel   | uma linha: `id`, para cancelar este link, e `token`, uma só vez              |
| `ver_convite(p_token)`                          | qualquer um, sem entrar | uma linha: `convidou` (primeiro nome, ou nulo), `equipe` e `papel`           |
| `aceitar_convite(p_token)`                      | quem entrou             | id da equipe                                                                 |
| `mudar_papel(p_equipe, p_pessoa, p_papel)`      | dono                    | nada                                                                         |
| `transferir_posse(p_equipe, p_novo_dono)`       | dono                    | nada                                                                         |
| `excluir_conta()`                               | a própria pessoa        | nomes das equipes que foram junto                                            |
| `ler_taticas(p_equipe)`                         | membro                  | `tatica`, `revisao`, `arquivada_em`, `criada_por`, `mudada_em`, `mudada_por` |
| `gravar_tatica(p_equipe, p_tatica, p_revisao)`  | dono e editor           | a nova revisão                                                               |
| `apagar_tatica(p_equipe, p_id, p_revisao)`      | dono e editor           | nada                                                                         |
| `ler_treinos(p_equipe)`                         | membro                  | `treino`, `revisao`, `mudado_em`, `mudado_por`                               |
| `gravar_treino(p_equipe, p_treino, p_revisao)`  | dono e editor           | a nova revisão                                                               |

Direto nas tabelas: ler `equipe`, `membro`, `perfil`, `convite` e `estudo`; arquivar
(`tatica.arquivada_em`); posição (`membro.posicao`); marcar e desmarcar estudo; renomear e excluir a
equipe; remover pessoa e sair; cancelar um convite (`convite.revogado_em`, pelo `id`).

### Táticas e treinos

- `tatica` e `treino` são o mesmo objeto que o aparelho guarda: o que entra volta igual. `lerTatica` e
  `lerTreino` continuam conferindo na leitura.
- Ao **criar**, mande `p_revisao` nula. Ao **editar**, a que veio com a leitura, e guarde a que voltar.
- Rede caiu no meio? Mande de novo, igual. Se já estava gravado, a resposta é a mesma.
- `mudou_no_servidor`: alguém gravou ou apagou depois da sua leitura. Leia de novo e deixe a pessoa
  escolher; nunca repita com a revisão nova sem ela ver.
- Texto com **meio emoji**, que sobra quando um campo corta no limite, é recusado: o Postgres não o
  guarda. Troque antes de enviar (`toWellFormed`, ou o equivalente onde ele não existir).
- `apagar_tatica` recusa a que está em algum roteiro **agora**, mesmo de treino cancelado. Não há
  histórico: tirou a tática do roteiro, ela pode ser apagada, ainda que o treino já tenha acontecido.
- Desenho e capa só aceitam os campos que o app conhece, e o texto do `JSON.stringify`, sem espaços.
- O roteiro pode citar uma tática que a equipe não tem, como as de exemplo: o app já sabe dizer qual
  falta.
- Marque no aparelho o que já subiu. Subir outra vez uma tática que a equipe apagou a cria de novo.
- Tipo criado e ainda sem uso não sobe: os tipos da equipe são os das táticas dela.
- Leia tudo a cada abertura, e guarde a cópia para abrir sem internet. O porquê, com números, está no
  [ADR 0007](../docs/adr/0007-ids-do-aparelho-e-revisao.md).

### Equipe e convite

- Até **50 pessoas** por equipe, com o dono. O convite não tem limite de usos: vale até vencer, ser
  revogado ou a equipe encher.
- Há tetos contra abuso, folgados para o uso normal: **10 equipes** de que a mesma pessoa é dona,
  **500 táticas** (com as arquivadas) e **2000 treinos** (com os passados e os cancelados) por equipe.
  Passou, `limite_atingido`. Editar o que já existe continua valendo.
- Convite vale no máximo 30 dias. O prazo conta pelo relógio do banco: para oferecer "30 dias", envie
  alguns minutos a menos.
- Ponha o token depois de `#` no link, e chame `ver_convite` por POST (o padrão de `rpc`): no
  endereço, ele ficaria gravado nos registros do servidor.
- Links caem sozinhos. Avise na tela que será preciso criar outros:
  - remover alguém revoga todos os da equipe;
  - rebaixar alguém, ou transferir a posse, revoga os de editor;
  - quem vira atleta, sai ou exclui a conta leva junto os que criou, porque não convida mais.
- Em `convite`, peça as colunas pelo nome: `select *` é recusado por causa de `token_hash`.
- Atualizar ou apagar direto na tabela o que não se pode **não dá erro**: volta com zero linhas.
  Confira o retorno.
- `excluir_conta()` leva junto a equipe em que a pessoa está sozinha. Diga isso **antes** de confirmar.

## Erros que a tela explica

Chegam no campo `message`.

| Código                    | Quando                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `convite_invalido`        | O token não existe, ou a equipe foi excluída                                                |
| `convite_revogado`        | Alguém cancelou o link, ou ele caiu com a saída ou o rebaixamento de alguém                 |
| `convite_vencido`         | Passou da validade, ou foi criado com validade no passado                                   |
| `convite_acima_do_limite` | Foi criado com validade acima de 30 dias                                                    |
| `equipe_cheia`            | A equipe já tem 50 pessoas                                                                  |
| `limite_atingido`         | Um dos tetos acima. Ao transferir a posse, quem já é dono de 10 equipes é quem a recebe     |
| `transfira_a_posse`       | O dono tentou sair, se rebaixar, dar o papel de dono, ou apagar a conta com gente na equipe |
| `pessoa_fora_da_equipe`   | A pessoa não é membro                                                                       |
| `sem_permissao`           | O papel não permite                                                                         |
| `mudou_no_servidor`       | A tática ou o treino mudou, ou foi apagado, depois que a pessoa leu                         |
| `tatica_usada_em_treino`  | Só se arquiva a tática que está no roteiro de algum treino, mesmo cancelado                 |

`documento_invalido` e qualquer mensagem de restrição (`..._check`, `null value`) são defeito do app, e
não da pessoa: ele mandou algo que não leria de volta, mais de 20 variantes, mais de 100
itens no roteiro, ou um campo que este banco ainda não conhece.

## Proteções que só aparecem com dois pedidos ao mesmo tempo

Nenhum teste de uma conexão só acusa a falta delas. Quem acusa é `concorrencia.test.mjs`:

| Onde               | Trava                            | Tirando, o que acontece                                           |
| ------------------ | -------------------------------- | ----------------------------------------------------------------- |
| `criar_convite`    | `for share` na própria linha     | Quem está perdendo a posse deixa para trás um link de editor vivo |
| `aceitar_convite`  | a linha da equipe                | Dois ocupam a última vaga                                         |
| `aceitar_convite`  | reler o convite, com `for share` | Entra quem acabou de ser removido, ou por link já revogado        |
| `criar_equipe`     | o perfil de quem será dono       | Duas ao mesmo tempo passam do teto                                |
| `transferir_posse` | as duas linhas antes de mudar    | O Postgres derruba um dos pedidos por impasse                     |
| `excluir_conta`    | as equipes da pessoa             | Some a equipe em que alguém acabou de entrar                      |
| `abrir_edicao`     | a linha da equipe                | Dois gravam por cima um do outro, ou se apaga tática já no treino |

## Limites conhecidos

- **Uma conta de má-fé consegue encher o banco.** O plano gratuito do Supabase dá 500 MB, e acima disso o
  banco pode parar de aceitar gravações, de todas as equipes. Os tetos limitam o estrago, mas não o
  impedem: 10 equipes cheias, com tudo no tamanho máximo, dariam uns 9 GB. No uso normal a folga é
  grande: 60 táticas têm perto de 150 kB de texto. Olhe o tamanho no painel de vez em quando; se subir sem
  explicação, procure a equipe com táticas ou treinos demais.
- **O teto de 2000 treinos conta os passados e os cancelados**, e treino não se apaga. Com três por
  semana, são quase 13 anos.
- Não há teto de convites por equipe.
