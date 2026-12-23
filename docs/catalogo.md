# Catálogo de exemplos

As sete táticas de exemplo respeitam a regra do jogo e tentam parecer jogo de verdade. **As posições, os
tempos e as reações do adversário são proposta nossa**, não vêm de fonte: o técnico ajusta ao que a equipe faz.

| Tática                 | Parte   | O que se lê no adversário                                                  | Variantes                              |
| ---------------------- | ------- | -------------------------------------------------------------------------- | -------------------------------------- |
| Escanteio com bloqueio | Ataque  | O marcador fica no bloqueio ou o larga                                     | Segundo pau · Bola para trás           |
| Lateral com paralela   | Ataque  | O goleiro espera ou sai                                                    | Finaliza · Devolve para trás           |
| Oito por trás          | Ataque  | O marcador da ala espera ou se adianta                                     | Bola no pivô · Paralela na ala         |
| Diagonal               | Ataque  | O marcador da ala olha só para a bola                                      | Nas costas                             |
| Marcação meia quadra   | Defesa  | Eles rodam a bola por fora ou acham o pivô                                 | Bola de ala a ala · Bola no pivô deles |
| Saída com o goleiro    | Inteira | O marcador da ala segue quem corta, ou três sobem e tapam os passes curtos | Saída curta · Bola longa no pivô       |
| Contra-ataque 3x2      | Inteira | Um marcador sai em quem conduz, ou os dois recuam e abrem para as pontas   | Passe na ponta · Conduz e finaliza     |

## Regras seguidas

| Situação            | Como aparece no desenho                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Escanteio           | Bola parada no arco de 25 cm do canto. Adversários a 5 m do arco (5,25 m do canto) até a bola sair                          |
| Lateral             | Bola parada sobre a linha lateral. Adversários a pelo menos 5 m dela até a bola sair                                        |
| Cobrança            | Só quem cobra pode pisar fora da quadra                                                                                     |
| Bloqueio            | Quem bloqueia corre até o lugar antes da cobrança e daí fica parado até a bola sair                                         |
| Quatro segundos     | No nosso campo, G solta a bola em menos de 4 s, contados pela corrida mais longa antes do passe                             |
| Devolver ao goleiro | Depois que G passa, a bola não volta para G. Ele só poderia tocá-la de novo no nosso campo se um adversário a tocasse antes |
| Arremesso de meta   | A saída também vale como um: G está na área e todos os adversários ficam fora dela até a bola sair                          |

O limite de quatro segundos com a bola rolando é **só do goleiro, no próprio campo**. Quem joga na linha não tem esse
limite; tem o das cobranças. Na "Bola longa no pivô" a bola passa do meio da quadra pelo alto: a regra geral permite, mas
a federação pode proibir isso no arremesso de meta de categorias de base e veteranos.

As da cobrança moram em `src/dominio/jogada/bolaParada.ts` e valem também para o meio das corridas; as de G, no teste dos
exemplos. Ele, em `src/features/exemplo/`, ainda cobra que ninguém atravesse marcador, que passe e chute passem a
1 m ou mais de quem está do outro lado, que o chute entre no gol e que a barra do bloqueio não cubra ninguém. Na quadra
inteira, onde peça e bola são 1,5 vez maiores, essas distâncias crescem junto.

## O que cada exemplo novo ensina

| Tática               | Princípio, e onde o lemos                                                                                                                                                                      | O que é proposta nossa                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Marcação meia quadra | Quem está mais perto aperta a bola, outro cobre atrás e a equipe toda se desloca para o lado dela [1]. Compacta, com ajuda de quem está do lado oposto [2]. Empurrar o jogo para fora [3]      | O losango. P como cobertura na diagonal, D chegando do meio para cortar o passe longo, D na dobra, E no segundo pau, P no corte |
| Saída com o goleiro  | Passar pela primeira linha com passe curto ou direto no pivô, e quem está perto chega para apoiar [4]                                                                                          | E cortando por dentro para F receber na ala. Os marcadores entre G e os nossos na outra variante. F como cobertura              |
| Contra-ataque 3x2    | O 3 contra 2 com adversários voltando é dos contra-ataques mais comuns, e o segundo pau, um bom lugar para acabar [5]. Conduzir pelo meio abre passe para os dois lados e atrai o marcador [6] | P roubando a bola, D e E nas pontas, F como cobertura e as duas leituras do marcador                                            |

O teste trava a lógica de cada uma: sempre há alguém nosso a até 3 m de quem tem a bola, entre ela e o gol, e outro na
cobertura, a até 7 m dele e mais perto do nosso gol do que a bola; G não toca duas vezes; são três contra dois do roubo ao chute; quem volta não alcança. Cobra também que ninguém
corra mais do que dá no tempo da bola (corrida a 7 m/s, condução a 5, passe a 12, e 0,8 s para dominar, que quem rouba
não tem: estimativas nossas) e que cada posição tenha uma corrida de mais de 2 m, que é a folga do Treinar.

O que a frase promete também se mede, em `frases.test.ts`: passe curto tapado tem adversário na linha da bola, marcador
que sai se aproxima de P, marcador que segue corre atrás, e o passe que roubamos ia para um deles. Na transição, D e E
não param: do roubo ao passe ou chute no contra-ataque, e desde que a bola vai a P na saída.

## Fontes

Nenhuma foi lida inteira: os sites não abrem de onde os exemplos foram feitos. Tudo abaixo é **só trecho**, visto no
resultado da busca. Falta a leitura inteira para fechar o catálogo.

- [Futsal Laws of the Game 2025-26](https://digitalhub.fifa.com/m/20d52e6779b53321/original/FUTSAL-Laws-of-the-Game-2025-2026.pdf)
- [Futsal Laws of the Game 2026-27](https://assets.the-afc.com/downloads/referees/Futsal-Laws-of-the-Game-2026-2027_EN.pdf)
- Goleiro: [Law 12, na página da federação inglesa](https://www.thefa.com/football-rules-governance/lawsandrules/laws/futsal/law-12---fouls-and-misconduct)
- Arremesso de meta: [Law 16, na mesma página](https://www.thefa.com/football-rules-governance/lawsandrules/laws/futsal/law-16---the-goal-clearance)
  e o [Livro de Regras 2025 da CBFS](https://lnfoficial.com.br/media/2025/02/Livro-de-Regras-2025-CBFS.pdf), que deixa a restrição na base a cada competição
- [1] FIFA, [defesa em bloco médio](https://www.fifatrainingcentre.com/media/native/test/futsal_Defending-in-a-mid-block-ES.pdf) e exercícios do mesmo grupo
- [2] FIFA, [o bloco médio na Copa do Mundo de 2021](https://www.fifatrainingcentre.com/en/game/tournaments/fifa-futsal-world-cup/the-mid-block-and-mid-press.php)
- [3] FIFA, [defesa em bloco baixo](https://fifatrainingcentre.com/en/practice/futsal/block-3/defensive-low-block.php)
- [4] FIFA, [usar o pivô para vencer a pressão](https://fifatrainingcentre.com/en/practice/futsal/block-2/using-the-pivot-to-overcome-the-press.php)
- [5] England Football, [contra-ataque no futsal](https://community.thefa.com/coaching/futsal/b/game-guide/posts/counter-attacking-in-futsal)
- [6] FIFA, [contra-ataque com superioridade](https://fifatrainingcentre.com/en/practice/futsal/block-4/exploiting-overloads-on-the-counter-attack.php),
  e Santana e Garcia, [a incidência do contra-ataque](https://revistas.ufg.br/fef/article/download/142/1224/5886), que citam Sampedro (1997)
