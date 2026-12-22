# 0008: Entrar com o Google e a equipe, só para quem usa

**Situação:** proposta em 22/12/2026. Ligar espera o ok do dono e o projeto do [banco](../../supabase/README.md) no ar.

## Decisão

1. **Desligada até ter os dois valores.** `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` são
   públicos e vêm do ambiente de quem exporta. Sem eles não há aba Equipe, `/equipe` e `/convite` são endereço não
   encontrado, e o código que fala com o banco nem sai na exportação. `scripts/exportar-web.mjs` apara os dois e para,
   sem mostrar o que veio, se só um estiver preenchido, se o endereço não for `https://`, ou se a chave não for a
   publicável (ou a "anon" antiga). Só `http://127.0.0.1` também passa, para as provas abaixo.
2. **O código da equipe chega quando alguém a abre.** `buscarTelas.ts` tem o único `import()`, para as duas rotas: com
   um em cada, o que elas dividem iria para o arquivo que toda página carrega.
3. **`auth-js` e `postgrest-js`, e não `supabase-js`.** São os mesmos pacotes que ele junta, sem o tempo real, os
   arquivos e as funções, que esta fatia não usa: 30 kB em vez de 60, comprimidos. A versão é fixa porque é
   código que guarda a sessão: ela muda por escolha, e com as provas abaixo.
4. **Login por PKCE, lido pela rota.** O Google devolve à tela de onde a pessoa saiu. A rota troca o código pela
   sessão e o tira do endereço. Desistir lá volta para a mesma tela, sem aviso de erro. Cada ida leva um número
   (`sb_flow_id`, opção experimental do `auth-js`), para duas abas poderem entrar ao mesmo tempo. O Supabase aceita
   esse acréscimo porque a volta é do mesmo domínio do _Site URL_.
5. **O código do convite não sai do aparelho além do necessário.** Vem depois de `#`, que o navegador não manda ao
   site; vai logo para o armazenamento e sai do endereço; só o banco o recebe, no corpo de um POST. É apagado ao
   entrar na equipe ou ao recusar.
6. **Tudo o que é da conta fica sob `prancheta:equipe:`.** Sair apaga o que tem esse começo, com ou sem internet, e só
   isso: táticas, treinos e marcas da pessoa ficam. A chave que o Google manda junto não é guardada. O que fica da
   equipe, com nomes e papéis, está no [ADR 0009](0009-taticas-da-equipe-no-aparelho.md). Se é o banco que recusa a
   sessão, ela sai do mesmo jeito, mas ficam o convite ainda não respondido e o que ela mudou e a
   equipe não viu: a pessoa entra de novo e continua deles.
7. **Sem foto na tela.** O desenho usa a letra da posição e a inicial. A foto viria do Google a cada abertura, contando
   a ele quem abriu o app, e o app nem a pede ao banco.

## Consequências

- Chave nova da conta precisa do prefixo do item 6, senão sobrevive à saída.
- Desligada, a equipe não deixa tela de onde sair. Por isso toda abertura sem os dois valores apaga o que tem o prefixo
  do item 6, depois da primeira tela (`lugar.ts`). Antes, o que a pessoa desenhou e a equipe não viu passa para o
  celular. Um aparelho que não abrir mais o app continua com a sessão: para
  encerrar todas, é no painel do Supabase.
- Sem internet, a aba Equipe diz isso e deixa tentar de novo: a lista de pessoas não abre guardada.
- O service worker guarda também o arquivo da equipe, em segundo plano, como o resto do app
  ([ADR 0005](0005-abrir-sem-internet.md)). Não guarda resposta do banco nem endereço com código.
- O `localStorage` é de todo o `paulo-marcos.github.io`: outro site publicado ali leria a sessão. Um domínio próprio
  resolveria.
- No app das lojas a equipe não aparece. Falta `navegador.native.ts`, com a janela de login do sistema, e o
  endereço de volta dele.

## Ligar

1. Siga o [README do banco](../../supabase/README.md) até o fim: ele diz os endereços de volta do login e as duas
   _Variables_ do GitHub.
2. Rode a publicação de novo.
3. Para desligar, apague as duas e publique. Cada aparelho perde a sessão na primeira vez que abrir a versão nova.

## Provas

No portão, `tests/equipe/` roda a camada do app contra as migrações reais, por papel. No navegador, fora dele porque
pede o Playwright na máquina, com um Google e uma API falsos:

```bash
npm run exportar:web   # sem os valores; copie dist para outra pasta
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:4811 EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_teste npm run exportar:web
node tests/navegador/provar-equipe.mjs <exportação sem> <exportação com> [pasta das telas]
```
