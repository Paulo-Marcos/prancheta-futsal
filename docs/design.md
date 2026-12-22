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
| suaveNoMarinho   | `#D5E1F7`             | Texto secundário sobre o marinho        |
| erro / erroFundo | `#B3261E` / `#FCE9E6` | Erro e ação destrutiva                  |
| ok / okFundo     | `#0B6B4F` / `#DFF3EB` | Acerto e "já estudei"                   |

Fonte Archivo, de 400 a 800. Botão com 52 px de altura e raio 14; cartão com raio 18; campo com 48 px;
nenhum alvo de toque abaixo de 44 px.

## Foco

Quem usa teclado vê um anel de 3 px, afastado 2 px: `tinta` no claro, branco no topo e na quadra. Nunca
amarelo, que na quadra quer dizer você. Na quadra e no convite para instalar o anel fica por dentro, porque
a borda deles encosta no claro. As setas trocam de aba, filtro, variante e posição, e movem a mira em Treinar.

## Celular pequeno

A quadra encolhe para os botões principais caberem sem rolar, e o marinho preenche os lados. A altura dela é
a menor entre largura × proporção e o que sobra da janela depois do topo, das abas e do painel essencial, com
piso de 260 px. A conta mora em `src/compartilhado/quadra/enquadramento.ts`.

## Editor

A peça escolhida tem anel branco tracejado; amarelo continua sendo só "você", e no editor ninguém é você. A
alça da curva é o círculo branco com um mais. Durante o arrasto só a peça se move, por transform: as setas
se redesenham quando ela é solta.

| Tela               | Endereço                            | Desenho                                                                      |
| ------------------ | ----------------------------------- | ---------------------------------------------------------------------------- |
| Criar tática       | `/criar`                            | EditorNova, EditorEscolherTipo, EditorTipo                                   |
| Copiar tática      | `/criar/copiar`                     | EditorCopiar                                                                 |
| Quadra de uma nova | `/criar/quadra`                     | EditorInicio, EditorSemPeca, Editor, EditorBola, EditorTeclado, EditorPasso  |
| Editar e detalhes  | `/tatica/<id>/editar`, `…/detalhes` | EditorVariante, EditorVariantes, EditorSair, EditorNaoSalvou, EditorDetalhes |
| Opções da tática   | no topo de `/tatica/<id>`           | TaticaOpcoes; só na tática criada pela pessoa                                |

Uma tática sem passos segue TaticaSemPassos. A que está guardada e não abre vira uma faixa na lista
(TaticasAviso), sem ser apagada; a faixa diz quando ela veio de uma versão mais nova do app.

Pelo teclado, as setas movem a peça em foco meio metro, Enter escolhe ou confirma, Espaço também alterna as
chaves e Esc cancela. A mira de "Quem recebe?" é a de Treinar, em branco.

Passo novo que só tem texto ou bloqueio não é gravado, porque nada anda nele: ao concluir ou salvar, o editor
para nesse passo e diz o que falta.

Os tipos de referência ficam em `src/dominio/tatica/tipos.ts`, em grupos. A lista é aberta: a pessoa cria os
que faltarem, e o filtro da lista mostra só os tipos que têm tática.

## Capturas

![Quadra, peças e bola](design/quadra-e-pecas.png)
![Setas, controles e estados](design/setas-controles-estados.png)
![Táticas, Aprender e Treinar](design/taticas-e-treinar.png)
![Treinar: longe, pelo teclado e resultado](design/treinar-longe-teclado-resultado.png)
![Busca sem resultado, tática não encontrada e convite para instalar](design/avisos-e-convite-de-instalar.png)
![Celular pequeno](design/celular-pequeno.png)
![Editor, treinos e equipe](design/editor-treinos-equipe.png)
![Convite e instalação](design/convite-e-instalar.png)

## No app

O que já virou código, capturado da versão web, ao lado do desenho.

![Treinar: desenho e app](design/app/comparacao-treinar.webp)
![Avisos: desenho e app](design/app/comparacao-avisos.webp)
![Celular pequeno: desenho e app](design/app/comparacao-celular-pequeno.webp)
![Criar e escolher o tipo: desenho e app](design/app/comparacao-editor-criar.webp)
![Novo tipo e copiar: desenho e app](design/app/comparacao-editor-tipo-e-copia.webp)
![Editor na quadra: desenho e app](design/app/comparacao-editor-quadra.webp)
![Folhas do editor: desenho e app](design/app/comparacao-editor-folhas.webp)
![Sem peça, teclado e falha ao salvar: desenho e app](design/app/comparacao-editor-estados.webp)
![Variantes, sem passos e aviso na lista: desenho e app](design/app/comparacao-editor-variantes-e-avisos.webp)
![Opções, detalhes e lista: desenho e app](design/app/comparacao-editor-tatica.webp)
![Editor em 360 × 640](design/app/editor-pequeno.webp)

As demais estão em [design/app](design/app/).
