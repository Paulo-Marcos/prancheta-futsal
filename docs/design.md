# Design

Todo componente visual nasce no Claude Design e só depois vira código. O canvas é a fonte:
[Prancheta: componentes e telas](https://claude.ai/artifact/DmiXcCoW3uvHRYqkT8JFeb) (acesso do dono).
As capturas abaixo são a referência de quem implementa. Mudou o canvas, atualize a captura no mesmo PR.

## Uma cor, um significado

| Na quadra              | Quer dizer                                                  |
| ---------------------- | ----------------------------------------------------------- |
| Amarelo `#FFC928`      | Você: sua peça, sua corrida, seu toque. Nada mais é amarelo |
| Azul-marinho `#0A1D42` | A sua equipe                                                |
| Branco cheio           | A bola. Linhas brancas são movimento                        |
| Coral `#F0603F`, com X | Adversário: menor, sem letra; o goleiro é quadrado          |

Forma também distingue, para não depender só de cor: corrida contínua, condução ondulada, passe
tracejado, chute mais grosso, bloqueio em barra.

## Cores da interface

| Nome             | Valor                 | Uso                                     |
| ---------------- | --------------------- | --------------------------------------- |
| fundo            | `#F2F5FA`             | Fundo das telas                         |
| cartao           | `#FFFFFF`             | Cartões e painéis                       |
| tinta            | `#0C1B33`             | Texto; seleção de variante e filtro     |
| suave            | `#4E5D78`             | Texto secundário                        |
| linha            | `#D9E1EE`             | Divisórias e borda de botão secundário  |
| contorno         | `#7F8FAB`             | Borda de campo                          |
| azul             | `#1656C4`             | Ação principal, uma por tela            |
| azulClaro        | `#E3ECFB`             | Fundo de ícone e ferramenta ativa       |
| marinho          | `#0D2C63`             | Topo e entorno da quadra, que se fundem |
| erro / erroFundo | `#B3261E` / `#FCE9E6` | Erro e ação destrutiva                  |
| ok / okFundo     | `#0B6B4F` / `#DFF3EB` | Acerto e "já estudei"                   |

Fonte Archivo, de 400 a 800. Botão com 52 px de altura e raio 14; cartão com raio 18; campo com 48 px;
nenhum alvo de toque abaixo de 44 px.

## Capturas

![Quadra, peças e bola](design/quadra-e-pecas.png)
![Setas, controles e estados](design/setas-controles-estados.png)
![Táticas, Aprender e Treinar](design/taticas-e-treinar.png)
![Editor, treinos e equipe](design/editor-treinos-equipe.png)
![Convite e instalação](design/convite-e-instalar.png)

## No app

O que já virou código, capturado da versão web. As duas primeiras põem o desenho ao lado do app.

![Quadra: desenho e app](design/app/comparacao-quadra.png)
![Telas: desenho e app](design/app/comparacao-telas.png)

As demais estão em [design/app](design/app/).
