# 0005: O app inteiro fica guardado no navegador

**Situação:** aceita em 22/12/2026.

**Decisão.** Um service worker escrito à mão (`public/sw.js`) guarda o app inteiro na primeira visita. Toda
abertura sai do que está guardado, e antes disso ele pergunta ao site qual é a versão no ar, em `versao.json`:

| O que acontece                                 | O que a pessoa vê                                      |
| ---------------------------------------------- | ------------------------------------------------------ |
| Mesma versão, ou sem rede                      | A guardada, na hora                                    |
| Versão nova, e ela chega inteira em até 4 s    | A nova, já nesta abertura                              |
| Rede lenta                                     | A guardada, em 4 s no máximo; a nova termina de baixar |
| Rede que conecta e não responde                | A guardada, em 1,5 s                                   |
| Site recusando ou fora do ar (403, 429, 5xx)   | A guardada                                             |
| Versão nova que não cabe no aparelho           | A nova, direto do site; sem rede, a última guardada    |
| Publicação pela metade, página nova sem código | A guardada                                             |
| Site sem `versao.json`, ou com ele estragado   | O que o site mandar: ninguém fica preso na guardada    |

Os 4 s são o limite de toda a espera, contado do início da abertura.

Em segundo plano, um arquivo que fique 1 minuto sem receber nada é cortado, e a abertura seguinte baixa só o que
falta. Sem esse prazo, um que parasse no meio sem dar erro prenderia a pessoa na versão antiga. Ele conta a falta
de avanço, e não o tempo todo, para não cortar quem baixa devagar.

**Por quê.** Guardar primeiro e atualizar depois, o comum, mostraria a versão velha em toda entrega. Buscar a
página no site primeiro mostraria a nova, mas com o código dela ainda por baixar: se o sinal caísse ali, a tela
ficaria em branco com um app inteiro no aparelho. Por isso só se abre versão guardada por inteiro.

**Nunca duas versões na mesma página.**

- `scripts/preparar-web.mjs` põe a versão no endereço do código. O nome que o Expo dá ao arquivo de entrada não
  é a soma do conteúdo dele, então não garante sozinho.
- Cada arquivo é conferido pela soma SHA-256 da lista antes de ser guardado, e a versão só passa a valer depois
  do último. Atualização interrompida continua de onde parou, e o que não mudou é copiado da versão anterior.
- A página aberta segue na versão dela, sem recarregar sozinha. A velha só é apagada numa abertura em que não há
  outra página do app.

**Consequências.**

- Arquivo novo na exportação entra na lista sozinho. A exportação reprova se o código citar um que ficou fora.
- Uma entrega baixa de 427 a 648 KB nas que foram medidas: o que muda sempre é o arquivo de entrada.
- O `sw.js` antigo lê o `versao.json` novo. Mudar o formato da lista exige que o antigo ainda a entenda.
- Voltar ao app que ficou em segundo plano não é abrir: para ver a versão nova é preciso fechá-lo e abrir.
- O domínio é dividido com outros sites: só se mexe em cache que começa por `prancheta:`. As táticas e os treinos ficam em
  outro lugar, o `localStorage`, que este arquivo não alcança.

**Limites.**

- O endereço sem a barra final, `/prancheta-futsal`, fica fora do alcance do service worker e não abre sem rede.
  O app e o ícone da tela inicial usam o endereço com a barra.
- Sem espaço para a versão nova, cada abertura com rede tenta baixá-la de novo.
- Wi-fi que troca a resposta do site pela página de entrada dele mostra essa página. Com HTTPS isso só acontece
  onde a rede instalou um certificado próprio no aparelho; no resto, vale como falta de rede.
- O iPhone pode apagar o que um site guardou quando ele fica um tempo sem uso. O navegador embutido de outros
  aplicativos pode não ter service worker, e aí o app segue como era. Nenhum dos dois foi testado.

**Saída, se ele sair com defeito.** Desligue a chave em `src/infraestrutura/aparelho/semInternet.json` e publique:

```json
{ "ligado": false }
```

A exportação passa a publicar `scripts/desligar-sem-internet.js` no lugar do `sw.js`, e o app deixa de ligá-lo.
O portão passa nos dois estados. O navegador confere o `sw.js` a cada abertura, mesmo com o guardado quebrado:

- A primeira abertura depois da entrega ainda pode sair do defeituoso, e a seguinte já vem do site.
- Se o defeito for nunca responder, o navegador leva uns 5 minutos para desistir dele e trocar.
- O que estava guardado só é apagado numa abertura sem outra página do app, para não tirar o código de baixo de
  uma edição em curso.
- Não basta apagar o `sw.js` do site: o navegador manteria o antigo.
- Enquanto a chave estiver desligada, a tela de tática recebida promete o que não acontece: reveja a frase
  "abre sem internet" em `TelaRecebida.tsx` se for ficar assim.

Para ligar de novo, volte a chave: quem abrir com internet guarda tudo outra vez.

**Prova no navegador.** Fica fora do portão, porque pede o Playwright instalado na máquina. Rode ao mexer no
`sw.js`, com duas exportações diferentes, cada uma copiada de `dist` depois de `npm run exportar:web`:

```bash
node tests/navegador/provar-sem-internet.mjs <exportação A> <exportação B>
```
