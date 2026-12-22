# 0005: O app inteiro fica guardado no navegador

**Situação:** aceita em 22/12/2026.

**Decisão.** Um service worker escrito à mão (`public/sw.js`) guarda o app inteiro na primeira visita. Toda
abertura sai do que está guardado, e antes disso ele pergunta ao site qual é a versão no ar, em `versao.json`:

| O que acontece                                | O que a pessoa vê                                   |
| --------------------------------------------- | --------------------------------------------------- |
| Mesma versão, ou sem rede                     | A guardada, na hora                                 |
| Versão nova, e ela chega inteira em até 2,5 s | A nova, já nesta abertura                           |
| Rede lenta                                    | A guardada, em até 4 s; a nova termina de baixar    |
| Rede que conecta e não responde               | A guardada, em 1,5 s                                |
| Versão nova que não cabe no aparelho          | A nova, direto do site; sem rede, a última guardada |
| Site sem `versao.json`                        | O que o site mandar: ninguém fica preso na guardada |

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
- O service worker e a lista são de entregas diferentes por alguns minutos: o `sw.js` antigo lê o `versao.json`
  novo. Mudar o formato da lista exige que o antigo ainda a entenda.
- Voltar ao app que ficou em segundo plano não é abrir: para ver a versão nova é preciso fechá-lo e abrir.
- O domínio é dividido com outros sites: só se mexe em cache que começa por `prancheta:`. As táticas ficam em
  outro lugar, o `localStorage`, que este arquivo não alcança.
- O endereço sem a barra final, `/prancheta-futsal`, fica fora do alcance do service worker e não abre sem rede.
  O app e o ícone da tela inicial usam o endereço com a barra.

**Saída, se ele sair com defeito.** O navegador confere o `sw.js` a cada abertura, mesmo que o guardado esteja
quebrado. Para desligar em todos os aparelhos, publique `scripts/desligar-sem-internet.js` no lugar dele e tire
`ligarSemInternet` de `app/_layout.tsx`:

```bash
cp scripts/desligar-sem-internet.js public/sw.js
```

A abertura seguinte à entrega apaga o que foi guardado, e a outra já vem do site. Não basta apagar o `sw.js`:
o navegador manteria o antigo.

**Prova no navegador.** Fica fora do portão, porque pede o Playwright instalado na máquina. Rode ao mexer no
`sw.js`, com duas exportações diferentes, cada uma copiada de `dist` depois de `npm run exportar:web`:

```bash
node tests/navegador/provar-sem-internet.mjs <exportação A> <exportação B>
```
