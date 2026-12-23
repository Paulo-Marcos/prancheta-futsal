# 0009: As táticas da equipe abrem de uma cópia, e a mudança espera num rascunho

**Situação:** proposta em 22/12/2026. Só vale com o banco ligado ([ADR 0008](0008-entrar-com-o-google.md)).

**Contexto.** A rede do ginásio cai, várias pessoas editam a mesma tática e muita gente já tem táticas só no celular.
A regra acima das outras: ninguém perde o que desenhou.

## Decisão

1. **Um lugar por vez**, lembrado no aparelho: uma das equipes da pessoa ou "Só neste celular". Ele escolhe de onde
   se lê e para onde se grava, e as telas não sabem qual é. Quem não tem equipe não vê nada disso. Um endereço de algo
   que está em outro lugar da pessoa abre lá, e ela passa a estar lá.
2. **Ler é da cópia; o servidor vem depois.** Cada equipe tem uma cópia inteira no aparelho, numa chave só, de quem a leu. A tela
   abre com ela, sem esperar o código que fala com o banco, e busca o novo ao abrir, ao voltar ao app e depois de
   gravar. Sem relógio e sem tempo real. O que não abre neste app continua na cópia como veio, e nunca é regravado.
3. **Gravar é no servidor; até ele confirmar, é rascunho.** O rascunho nasce na primeira mudança, guarda a revisão de
   onde partiu e só sai do aparelho por três caminhos: o servidor confirmou, a pessoa descartou, ou ele já está
   guardado em outro lugar. Sem internet ele espera um toque: enviar sozinho, dias depois, surpreenderia a pessoa.
   Quem volta a editar o que tem rascunho escolhe entre continuar dele e descartá-lo, e descartar pergunta de novo.
   - **O rascunho e o estudo pendente têm dono**, a pessoa que a tela abriu, e o dono faz parte da chave. Só ela os vê,
     envia e retoma. Cada pedido leva o nome de quem a tela mostra, e quem o assina confere com a mesma leitura da
     sessão: se outra aba trocou de conta, nada sai, e a tela oferece guardar só no celular. O de outra conta passa para "Só neste celular" na leitura seguinte.
   - **Duas abas da mesma conta dividem um rascunho por tática.** Largar a edição numa não apaga o que outra guardou.
     Antes de escrever a primeira vez por cima do que outra deixou e esta não viu, o app o põe em "Só neste celular".
     É uma vez por edição, para as duas abertas não encherem o celular de cópias.
   - **App atualizado não é falta de internet.** Se o código que fala com o banco não chega e o site responde, pode ter
     saído uma versão nova, ou ele só falhou desta vez. Daqui não se sabe qual: a tela diz que faltou uma parte do app,
     oferece tentar de novo e, se continuar assim, fechar e abrir. A mudança espera no rascunho.
4. **Conflito é escolha de gente.** Na tática, a dela vira cópia; no treino, ela pode trocar pela dela, com a revisão lida
   de novo. Se quem mudou antes foi ela mesma, em outro celular ou num envio sem resposta, pode trocar também na tática.
   Trocar não descancela o treino que alguém cancelou, e a janela diz que ele foi cancelado.
5. **Sair não apaga trabalho de surpresa.** Só duas saídas apagam rascunho, a da conta e a da equipe. As duas avisam
   antes o que se perde e apagam só o que o aviso citou. A da conta avisa também do "Já estudei" por enviar, e deixa o
   de outra pessoa. Se outra entrou enquanto o servidor respondia, só sai o que é de quem saiu. Quem pediu para sair não
   lê que a entrada deixou de valer, e a leitura que estava no ar não traz a equipe de volta: só se guarda o que se leu
   de quem ainda está dentro. No aparelho, esse pedido só existe no lugar da sessão: se o app fechar antes de ela sair, a
   pessoa segue dentro como se não tivesse pedido. Toda gravação, também criar, aceitar convite, sair da equipe e
   excluí-la, descarta a leitura que começou antes dela; vale para a aba aberta, e não entre duas. Nas outras a cópia some e o rascunho não:
   - **Sessão recusada ou vencida**, pelo banco ou pelo próprio pacote de login: ele espera a pessoa entrar de novo e sobe com a revisão de onde partiu. O aviso diz
     o que falta enviar e deixa, em vez disso, guardar só no celular ou ver o que é só da pessoa sem mexer no que espera.
     O estudo pendente espera junto. Se quem entrar for outra pessoa, ou não der para
     saber de quem ele é, passa para "Só neste celular", e não sobe em nome de quem entrou.
   - **Tirada da equipe, ou equipe desligada:** passa para "Só neste celular", ao lado do que já houver lá. O que não
     couber continua como rascunho, a tela diz qual é, e cada leitura tenta de novo.
6. **"Já estudei" não pede internet.** Fica pendente e sobe com a próxima leitura: repetir dá no mesmo.
7. **Levar do celular é copiar.** As táticas vão antes dos treinos, uma por vez, e a daqui fica onde está. Tentar de
   novo relê a equipe e reconhece o que já chegou pelo conteúdo. Id que a equipe usa para outra coisa vira um id novo,
   ajustado no treino que o cita. O que a equipe recusa não segura os outros, e a tela diz qual foi e por quê: nome acima
   do limite quem encurta é a pessoa, nunca o app. O aparelho lembra o que levou: se sumiu de lá, foi a equipe que apagou, e só volta se
   a pessoa marcar.

8. **O código da equipe só chega a quem tem uma.** Na abertura fica o que descobre se há equipe neste aparelho; o resto
   vem num pacote só, `src/features/levar/daEquipe.ts`, por `src/compartilhado/lugar/pacote.ts`. Se ele não chega, a tela
   diz que a equipe não abriu e deixa tentar de novo: nunca mostra a lista de quem não tem equipe, nem toca nos
   rascunhos. O service worker guarda o pacote com o resto do app.

## Por quê

**Cópia inteira, e não por tática.** O [ADR 0007](0007-ids-do-aparelho-e-revisao.md) já relê tudo a cada vez. Trocar uma
chave inteira não deixa meia equipe no aparelho, e perder a cópia não perde nada: ela não guarda trabalho de ninguém.

**Rascunho separado da cópia.** Uma lista que misturasse os dois mostraria como da equipe o que só um celular tem.

**Sem biblioteca de sincronização.** São uma leitura, uma gravação e um rascunho. Juntar mudanças de duas pessoas numa
mesma jogada daria um desenho que nenhuma fez.

## Consequências

- Tudo fica sob `prancheta:equipe:`: a cópia, com os nomes e papéis de quem está na equipe, os rascunhos, os estudos
  pendentes e o que já foi levado. Sair da conta apaga, menos rascunho e estudo que o aviso não citou.
  Se outra pessoa já entrou por outra aba, o que é dela fica como está.
- Quem tem equipe vê a cópia, e não os exemplos, já no primeiro desenho: um script no `<head>` os esconde, como faz
  com os arquivados. Só vai na exportação com o banco.
- `src/compartilhado` e as telas nunca importam o servidor: `ligacao.ts` recebe dele, de `app/_layout.tsx`, o jeito de
  buscá-lo. Um `import` a mais traria o código do banco para toda página.
- O que as telas usam do pacote passa por `pecas.ts` e `pacote()`. Um `import` direto de `telas.ts` ou de
  `repositorio.ts` o traz de volta para a primeira tela. O que os dois pacotes da equipe dividem também vai para lá: por
  isso `lembrado.ts` e `nomes.ts` são pequenos e separados.
- Com as duas abas editando ao mesmo tempo, o rascunho é o da última que escreveu. O que está na tela da outra continua
  lá, e ela volta a guardá-lo na próxima mudança ou ao salvar.
- Os limites dos campos ficam em `src/dominio/tatica/limites.ts` e `src/dominio/treino/limites.ts`. São os do banco, e
  um teste grava tudo no limite e um a mais.
- O que vai para o banco passa por `src/dominio/equipe/documento.ts`, que monta só os campos do formato e tira metade
  de emoji. Campo novo na tática ou no treino precisa entrar ali também.

## Provas

`tests/equipe/` roda a camada do app contra as migrações reais, com um aparelho por pessoa e uma rede que cai antes
do pedido ou antes da resposta. No navegador, fora do portão, com as mesmas exportações do ADR 0008:

```bash
node tests/navegador/provar-partilha.mjs <exportação sem> <exportação com> [pasta das telas]
```
