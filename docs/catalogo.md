# Catálogo de exemplos

As quatro táticas de exemplo respeitam a regra do jogo e tentam parecer jogo de verdade. **As posições, os
tempos e as reações da defesa são proposta nossa**, não vêm de fonte: o técnico ajusta ao que a equipe faz.

## Regras seguidas

| Situação  | Como aparece no desenho                                                                            |
| --------- | -------------------------------------------------------------------------------------------------- |
| Escanteio | Bola parada no arco de 25 cm do canto. Adversários a 5 m do arco (5,25 m do canto) até a bola sair |
| Lateral   | Bola parada sobre a linha lateral. Adversários a pelo menos 5 m dela até a bola sair               |
| Cobrança  | Só quem cobra pode pisar fora da quadra                                                            |
| Bloqueio  | Quem bloqueia corre até o lugar antes da cobrança e daí fica parado até a bola sair                |

A conferência mora em `src/dominio/jogada/bolaParada.ts` e vale também para o meio das corridas. O teste
dos exemplos, em `src/features/exemplo/`, ainda cobra que ninguém atravesse marcador, que passe e chute
passem a 1 m ou mais de todo adversário, que o chute entre no gol e que a barra do bloqueio não cubra ninguém.

## Fontes

Lidas **só em trecho**; falta a leitura inteira para fechar o catálogo.

- [Futsal Laws of the Game 2025-26](https://digitalhub.fifa.com/m/20d52e6779b53321/original/FUTSAL-Laws-of-the-Game-2025-2026.pdf)
- [Futsal Laws of the Game 2026-27](https://assets.the-afc.com/downloads/referees/Futsal-Laws-of-the-Game-2026-2027_EN.pdf)
