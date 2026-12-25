# Design

Todo componente visual nasce no Claude Design e só depois vira código. O canvas é a fonte:
[Prancheta: componentes e telas](https://claude.ai/artifact/DmiXcCoW3uvHRYqkT8JFeb) (acesso do dono).
As capturas abaixo são a referência de quem implementa. Mudou o canvas, atualize a captura no mesmo PR.

## Uma cor, um significado

| Na quadra              | Quer dizer                                                  |
| ---------------------- | ----------------------------------------------------------- |
| Amarelo `#FFC928`      | Você: sua peça, sua corrida, seu toque. Nada mais é amarelo |
| Azul-marinho `#0A1D42` | A sua equipe; o goleiro é quadrado, com a letra G           |
| Branco cheio           | A bola. Linhas brancas são movimento                        |
| Coral `#F0603F`, com X | Adversário: menor, sem letra; o goleiro é quadrado          |

Forma também distingue, para não depender só de cor: corrida contínua, condução ondulada, passe
tracejado, chute mais grosso, bloqueio em barra. Bola solta até 2 m do gol, à frente ou dos lados, é chute
("Você finaliza"); em outro lugar é passe no espaço ("Você toca no espaço"). A regra é uma só, em
`src/dominio/jogada/bolaSolta.ts`, para o texto e para a seta. O passe do adversário é tracejado em coral
claro: a bola só pode ser dele na defesa e na quadra inteira.

## Partes da quadra

Cada tática é desenhada numa parte só, escolhida ao criar: Ataque, Defesa ou Inteira. O nosso gol fica sempre
embaixo. O recorte e a escala de cada uma moram em `RECORTES`, em `src/dominio/quadra/medidas.ts`.

- **Na inteira, peças, setas e marcas ficam 1,5 vez maiores** em relação ao campo, para a letra continuar
  legível. As distâncias seguem em metros: "Certo, a 1,2 m" quer dizer o mesmo nas três partes.
- O toque vale num raio de 22 px em volta da peça, seja qual for o tamanho dela na tela.
- As partidas mudam com a parte: na defesa a bola começa com o adversário; na inteira o nosso goleiro entra.
- Quem não tem a bola "aperta" quando chega mais perto de quem tem; as outras ações estão em
  `src/dominio/jogada/acaoDaPosicao.ts`.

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
a borda deles encosta no claro. As setas trocam de filtro, variante e posição, e movem a mira em Treinar. O
painel lateral prende o foco e, ao fechar, o devolve a quem o abriu.

## Sem rolagem

A tática, o editor, Criar e Detalhes cabem na altura visível (`100dvh`), a partir de 360 × 560. O painel tem
a altura do que mostra, e a quadra fica com o resto; quando falta altura ela encolhe, e o marinho preenche os
lados. O piso é de 180 px, em `src/compartilhado/quadra/MolduraDaQuadra.tsx`: só abaixo dele, como no celular
deitado, é a tela que rola. A lista de táticas rola, porque é conteúdo, e o cabeçalho dela fica.

- **A quadra não muda de tamanho** entre passos, pergunta, resposta e resultado: o lugar do texto tem altura
  fixa (a partir de 95 px, título e três linhas), e os cartões do resultado tomam o lugar das barras. Entre Aprender e
  Treinar também não: a medida é da tela, e a quadra só aparece depois dela, já no tamanho certo.
- **Texto comprido** sai em letra menor. Quando sobra altura embaixo da quadra, o lugar cresce até caber o mais
  comprido da variante, igual em todas as etapas e nos dois modos. Se ainda não couber, só ele rola: a última
  linha se apaga e uma seta azul para baixo diz que há mais. Os botões não saem de onde estão.
- **Cada etapa tem a sua dica**: "Quando usar" no início; depois, "Passo 2 de 4" e o que você faz, com o ponto
  amarelo. A frase vem do desenho, em `src/dominio/jogada/acaoDaPosicao.ts`.

## Botões de Aprender

Da esquerda para a direita: voltar, "Ver tudo" e o principal. O canto direito é sempre o de avançar: "Primeiro
passo" e "Próximo passo" têm a seta depois do nome; "Agora treine", no fim, não tem, porque sai dali. Nenhuma
outra coisa na tela usa essa seta. Abaixo de 360 px de largura somem os ícones, nunca o nome: primeiro essa seta e,
perto de 320 px, também o de "Ver tudo", que encolhe.

- **"Ver tudo" vira "Parar"** enquanto a jogada toca sozinha, no mesmo botão e na mesma largura. Parar leva as
  peças ao fim do passo que está na tela, sem pular. Avançar, voltar, tocar numa barra, trocar de variante ou
  sair por uma ação das Opções também encerram. Quem pede menos movimento vai direto ao fim e nunca vê "Parar".
- **O nome que muda sozinho não pega o dedo no caminho**: por 0,4 s depois de "Agora treine" chegar, ou de
  "Parar" voltar a "Ver tudo", o toque nesse botão não vale. Nos outros vale.

## Antes de começar

No início não há passo para onde voltar, e o lugar de "Voltar um passo" mostra o que há para ver antes. Do passo 1 em
diante ele volta a ser o Voltar.

| O que a tática tem            | Botão                     | Leva a                         |
| ----------------------------- | ------------------------- | ------------------------------ |
| Vídeo, com ou sem orientação  | "Vídeo", fundo azul claro | Folha "Antes de começar"       |
| Só orientação                 | "Dicas", fundo azul claro | A mesma folha                  |
| Nada, para quem pode editá-la | "+ Vídeo", só com borda   | Detalhes, já na folha de colar |
| Nada, para quem não pode      | Voltar apagado            |                                |

- **O botão tem 56 px**, 4 a mais que o Voltar, e "Ver tudo" encolhe os mesmos 4: "Primeiro passo" não sai do lugar.
- **Por 0,4 s depois de nascer ele não ouve**: o segundo toque de quem voltou ao início cairia nele. A folha também não.
- **Na tática sem passos** ele fica ao lado de "Editar na quadra", ou sozinho para quem não edita. "+ Vídeo" não aparece ali.
- **A folha** mostra a orientação com as linhas de quem escreveu, e os vídeos. Tocar num abre o site em outra aba; o vídeo
  sem nome é "Vídeo 1", pelo lugar na lista. Nada carrega de outro site antes do toque ([ADR 0010](adr/0010-videos-so-por-link.md)).
- **Em Detalhes**, os vídeos são mais um campo: nada é gravado até "Salvar tática", e sair pergunta. Voltar fecha uma folha
  por vez. Em tela com menos de 640 px de altura os espaços apertam, e os cinco campos cabem em 360 × 560. Só com o
  aviso de nome vazio os campos rolam, com o botão à vista.
- **Na equipe** o campo e o "+ Vídeo" não aparecem enquanto o banco não guarda vídeo; a orientação, sim.

| Tela             | Desenho                                                                     |
| ---------------- | --------------------------------------------------------------------------- |
| Início da tática | VidInicio, VidInicioDica, VidInicioPor, VidPequeno, VidSemPassos            |
| Folha            | VidFolha, VidFolhaMinha                                                     |
| Detalhes         | VidDetalhes, VidDetalhesPequeno, VidGerir, VidColar, VidColarErro, VidCheio |

## Painel lateral

As escolhas ficam num painel de 316 px que entra pela direita: "Opções" na tática e "Mostrar" na lista. O que se
escolhe vale na hora, com o painel aberto. A aba da tática é marinho, de 72 × 64 px, na borda direita: o ícone de
ajustes, o mesmo do filtro da lista, a letra de quem usa e a palavra "Opções". O toque nela é o caminho principal,
porque no Android o gesto da borda é o voltar do sistema. Puxar para a esquerda também abre, na aba ou em qualquer
ponto do painel branco fora dos botões, longe da borda; o gesto que começa na vertical é da rolagem do texto.
Arrastar para a direita fecha. Fecha ainda no ✕, no fundo, no Esc e no voltar, do Android ou do navegador: quem
chegou por um link, sem tela atrás, sai, como antes. Só transform e opacidade se movem, e nada se move para quem
pede menos movimento.

Por 0,4 s depois do toque que abre, o painel não ouve outro: o segundo de um toque duplo cairia numa opção que a
pessoa nem viu. Arrastar para fechar vale desde o começo, e quem abriu puxando pode tocar logo.

As ações de Opções são botões com ícone e nome, dois por linha, sem explicação. Em tela com menos de 640 px de
altura útil o painel aperta os espaços: duas variantes, com a descrição em duas linhas, cabem em 360 × 560.

## Já estudei

A marca é da tática inteira e, fora da equipe, só deste aparelho ([ADR 0006](adr/0006-marcas-fora-da-tatica.md)). Liga e desliga na
chave de Opções e no fim de Treinar, no botão ao lado de "Treinar de novo", que fica verde com ✓. A recebida por
link só tem a marca depois de guardada.

- **A lista** diz "✓ Já estudei" no cartão. O painel "Mostrar" é uma escolha só, com quantas são: a situação ou um
  tipo, nunca os dois. Com filtro ligado, a etiqueta embaixo da busca diz o que está na lista, e tocar nela volta a
  todas sem perder a palavra buscada.
- **Se o aparelho não grava**, a marca não muda na tela e o aviso aparece ali mesmo; no resultado, no lugar do
  conselho, para a quadra não pular.

| Tela          | Desenho                                                                     |
| ------------- | --------------------------------------------------------------------------- |
| Opções        | CurtoOpcoes (exemplo), OpcoesMinha (da pessoa), OpcoesPequeno (360 × 560)   |
| Resultado     | CurtoResultado, ResultadoEstudada                                           |
| Lista, filtro | CurtoLista, CurtoFiltro, ListaFalta, ListaEstudouTudo, ListaNenhumaEstudada |

## Arquivar e apagar

"Arquivar" em Opções abre uma folha por cima do painel. A arquivada some da lista, da busca, das contagens e da
escolha para o roteiro; continua abrindo pelos treinos, pelo endereço e em "Arquivadas", no pé do painel "Mostrar",
que só existe quando há alguma. Nela, Opções tem a etiqueta "Arquivada" ao lado do título e troca
"Arquivar" por "Desarquivar". A página exportada já vem com os exemplos: um script no `<head>` esconde os arquivados
antes do primeiro desenho, para nenhum piscar na lista.

- **"Apagar para sempre"** só aparece na folha da tática da pessoa que nenhum treino usa. Pergunta outra vez e
  confere os treinos de novo na hora: se um passou a usá-la, volta à primeira folha e diz por quê.
- **Voltar** fecha uma pergunta por vez, depois o painel.
- **Depois de arquivar ou apagar**, a tela espera 0,4 s antes de ir para Táticas, ou para o treino de onde a pessoa
  veio: o segundo de um toque duplo ainda cai na folha, que não ouve.

| Tela   | Desenho                               |
| ------ | ------------------------------------- |
| Folhas | Arquivar, ArquivarUsada, ApagarTatica |
| Opções | OpcoesArquivada                       |
| Lista  | CurtoFiltro, ListaArquivadas          |

## Editor

A peça escolhida tem anel branco tracejado; amarelo continua sendo só "você", e no editor ninguém é você. A
alça da curva é o círculo branco com um mais. Durante o arrasto só a peça se move, por transform: as setas
se redesenham quando ela é solta.

Na quadra inteira o painel é baixo e tem altura fixa: a fila de passos, uma linha de 48 px e o botão. A linha é o
texto do passo, que se escreve numa folha. Com uma peça escolhida ela vira quatro botões, os três da peça e
"Texto", que abre a mesma folha; no Início, as duas chaves; em "Dar a bola", a pergunta; e o aviso a toma até ser fechado. A quadra não muda de tamanho nem de lugar.
A orientação que não cabe ali fica nas opções do passo. Cada ida à folha do texto se desfaz sozinha.

| Tela               | Endereço                            | Desenho                                                                                                                                       |
| ------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Criar tática       | `/criar`, em duas etapas            | QuadraEscolher, PartidaInteira, EditorNova, EditorEscolherTipo, EditorTipo                                                                    |
| Copiar tática      | `/criar/copiar`                     | EditorCopiar                                                                                                                                  |
| Quadra de uma nova | `/criar/quadra`                     | EditorInicio, EditorSemPeca, Editor, EditorBola, EditorTeclado, EditorPasso; na inteira, EditorInteira, EditorInteiraPeca, EditorInteiraTexto |
| Editar e detalhes  | `/tatica/<id>/editar`, `…/detalhes` | EditorVariante, EditorVariantes, EditorSair, EditorNaoSalvou, EditorDetalhes                                                                  |
| Ações de editar    | no painel Opções de `/tatica/<id>`  | OpcoesMinha; na de exemplo, "Editar cópia"                                                                                                    |

O editor abre na variante que estava na tela, e concluir volta para ela; a cópia de uma tática de exemplo também.
Se a variante do endereço não existe mais, vale a principal.

Uma tática sem passos segue TaticaSemPassos. A que está guardada e não abre vira uma faixa na lista
(TaticasAviso), sem ser apagada; a faixa diz quando ela veio de uma versão mais nova do app.

Pelo teclado, as setas movem a peça em foco meio metro, Enter escolhe ou confirma, Espaço também alterna as
chaves e Esc cancela. A mira de "Quem recebe?" é a de Treinar, em branco.

Passo novo que só tem texto ou bloqueio não é gravado, porque nada anda nele: ao concluir ou salvar, o editor
para nesse passo e diz o que falta.

Os tipos de referência ficam em `src/dominio/tatica/tipos.ts`, em grupos. A lista é aberta: a pessoa cria os
que faltarem, e o filtro da lista mostra só os tipos que têm tática.

## Como usar

O tutorial é feito nas telas do app, com uma tática que só existe nele (rota `/como-usar`): não entra na lista, na busca,
em treino nem em link. São três partes, com "Sair" no lugar da seta de voltar: **Assistir** e **Treinar** são as telas da
tática, sem a aba de opções; **Criar um passo** é o editor, com uma tarefa de cada vez.

- **O cartão marinho** abre a lista. "Novo por aqui?" é para quem não tem no aparelho tática própria, estudo ou arquivada,
  treino nem posição escolhida; o que é da equipe não conta. "Continue de onde parou" diz a parte. Quem termina de treinar
  já fez o tutorial, mesmo sem criar. "Como usar o app", no fim da lista, fica sempre e recomeça; na
  equipe ainda sem táticas não há lista, e ele não aparece.
- **Recarregar** continua na mesma parte, e em "Você já sabe estudar uma tática" fica ali. O passo montado e não guardado
  não volta: "Criar um passo" recomeça. Quem segue sem dizer a posição é a ala esquerda até o fim, mesmo que tenha outra
  escolhida no app.
- **Um convite de cada vez**: o de instalar espera o tutorial ser feito ou dispensado. Na equipe, o cartão dá a vez às
  mudanças por enviar, mas fica embaixo da faixa "Sem internet": que não há sinal só se sabe com a lista já à vista.
- **O cartão vem na página exportada**, para não empurrar a lista. Um script no `<head>` o tira de quem não é novo e, para
  quem parou no meio, guarda o lugar, que é do mesmo tamanho. Numa equipe, ele e "Como usar o app" esperam a lista.
- **O anel azul claro** em volta de um botão (`DESTAQUE`) aponta o próximo toque: 5 px, azul a 24%, sem piscar.
- **A mão** repete o arrasto até a peça sair do lugar. Para quem pede menos movimento, fica parada.
- **O passe é o do editor**, com os mesmos toques: "Dar a bola", a pergunta "Quem recebe?" e a peça. Uma prova faz a mesma
  sequência nos dois e compara o desenho. Só D vale, mesmo com outra peça em cima; tocar em outra ou num ponto vazio diz
  onde tocar.
- **O anel de quem recebe** só aparece com a pergunta aberta: branco, tracejado, 1,75 m de raio, por fora do anel amarelo
  de "você", que também pode ser D. Fica também pelo teclado, onde no editor só a mira aponta.
- **O apagado diz por quê** a quem usa leitor de tela: "Pronto. Falta o passe." Apagado é fundo claro com texto suave, que
  ainda se lê, e não o texto claro do desenho.
- **Treinar ensina em vez de contar**: no lugar do texto do passo, uma frase por tipo de resposta (`frases.ts`).
  Ela aponta a seta amarela, e não o círculo tracejado: quando a peça para, o tracejado que se vê é o de onde ela saiu.
- **Guardar e continuar** cria a tática onde a pessoa já cria as outras. Na equipe, a pergunta diz que é nela; quem não
  cria táticas ali só vê "Ver as táticas". Enquanto a equipe não responde, o botão diz "Guardando…" e dá para sair: quem
  sai não é trazido de volta, e a lista mostra o que a equipe ainda não recebeu.

Diferenças do desenho: "Curvar" e "Bloquear" ficam apagados também na hora de tocar em "Dar a bola"; a bola do
chute entra 40 cm mais para dentro, porque no desenho cruzava a linha por fora da trave.

## Compartilhar por link

| Tela                | Endereço                               | Desenho                                                                        |
| ------------------- | -------------------------------------- | ------------------------------------------------------------------------------ |
| Compartilhar        | no painel Opções de `/tatica/<id>`     | Compartilhar, CompartilharEnviar                                               |
| Tática recebida     | `/recebida#<código>`                   | Recebida, RecebidaIgual, RecebidaQuebrada, RecebidaOpcoes, RecebidaOpcoesIgual |
| Abrir link recebido | no mais da lista, ao lado de criar uma | CriarOuReceber, ColarLink, ColarLinkErro                                       |

A mesma tela quebrada diz se o link veio cortado, alterado ou de um app mais novo. Depois de "Só ver" ou
"Ver a recebida", o painel Opções troca as ações por uma só, "Guardar" ou "Guardar como cópia". O formato do
link está no [ADR 0004](adr/0004-tatica-inteira-no-link.md).

## Treinos

As abas de baixo levam a Táticas e a Treinos, e a Equipe quando ela está ligada. Os treinos ficam no aparelho ou na
equipe, e o calendário começa vazio.

| Tela              | Endereço                                 | Desenho                                                                                       |
| ----------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| Calendário        | `/treinos`                               | Calendario, TreinosVazio, TreinosDiaVazio                                                     |
| Marcar treino     | `/treinos/novo?dia=…`                    | TreinoNovo, TreinoRoteiro, TreinoEscolher, TreinoAtividade, TreinoItem, TreinoDia, TreinoHora |
| Treino            | `/treinos/<id>`                          | Treino, TreinoOpcoes, TreinoCopiar, TreinoCancelado                                           |
| Editar            | `/treinos/<id>/editar`                   | as de marcar                                                                                  |
| Tática do roteiro | `/tatica/<id>?variante=<id>&treino=<id>` | a da tática, com a seta de volta para o treino                                                |

- **Data e hora são as do relógio do ginásio**, sem fuso: 20h continua 20h em viagem e no horário de verão. A
  semana começa na segunda. Fim menor que o começo é do dia seguinte, e o treino pertence ao dia em que começa.
- **Dia do calendário**: contorno azul é hoje; azul cheio é o dia mostrado embaixo ou, sem escolha, o do próximo
  treino. Ponto é treino marcado, xis é cancelado, e o leitor de tela ouve o dia completo.
- **Roteiro**: a soma aparece contra a duração e pode passar dela; a tela diz por quanto. A ordem muda pela
  alça, por Subir e Descer e, no teclado, pelas setas na alça.
- **Tática que sumiu** do aparelho fica no roteiro como indisponível, com o nome guardado no item.
- **Foco e objetivo compridos** só param em duas linhas quando falta lugar para o roteiro; tocar neles mostra
  os dois inteiros. Nas folhas, o calendário tem sempre a altura de seis semanas: as setas não andam.
- **Táticas marcadas e não colocadas** não somem caladas: voltar pergunta se entram no roteiro.
- Só rolam os próximos, o roteiro e a escolha de táticas, cada um na própria área. Em 360 × 560, os dados do
  treino também, com o botão à vista. Com o teclado aberto, o campo em foco volta sozinho à vista.

## Equipe

Só aparece com o banco ligado ([ADR 0008](adr/0008-entrar-com-o-google.md)). Na tela, quem é dono da equipe é o **Técnico**.

| Tela             | Endereço            | Desenho                                                        |
| ---------------- | ------------------- | -------------------------------------------------------------- |
| Entrar           | `/equipe`           | EqEntrar, EqEntreDeNovo                                        |
| Criar a primeira | `/equipe`           | EqCriar                                                        |
| Quem está aqui   | `/equipe`           | EqMembros, EqSemPosicao, EqPessoa, EqRemover, EqPosse, EqFalha |
| Suas equipes     | `/equipe`           | EqSuasEquipes, EqNome, EqExcluirEquipe                         |
| Convidar         | `/equipe`           | EqConvidar, EqConvitePronto                                    |
| Sua conta        | `/equipe`           | EqConta, EqSairSozinho, EqSairDono, EqExcluirConta             |
| Convite recebido | `/convite#<código>` | EqConvite, EqConviteDentro, EqConviteNaoVale, EqConviteCheia   |

- O que o papel da pessoa não permite não aparece. Para quem é atleta, as linhas de "Quem está aqui" não abrem.
- Posição e papel valem no toque, sem "Salvar". Remover, passar a posse, sair da equipe, excluir a equipe e excluir a conta perguntam antes.
- Excluir a equipe diz quantas táticas, treinos e pessoas perde, contadas no banco; sem a contagem, fala sem números. Com mais gente, pede o nome da equipe escrito (acento e maiúscula não contam).
- Quem é técnico com mais gente na equipe não sai nem exclui a conta: vai à lista, com a dica de quem tocar para passar a posse.
- O link inteiro não aparece na tela, só o começo do código. Depois de fechada a folha ele não volta: cria-se outro.
- Só a lista de pessoas rola, por dentro do cartão.

## Táticas e treinos da equipe

O porquê está no [ADR 0009](adr/0009-taticas-da-equipe-no-aparelho.md). Os endereços são os mesmos das telas do celular;
o que muda é o lugar, escolhido no topo de Táticas e de Treinos. Sem equipe, o seletor não existe.

| Tela                | Endereço                   | Desenho                                                                  |
| ------------------- | -------------------------- | ------------------------------------------------------------------------ |
| Lista e seletor     | `/`                        | EqTaticas, EqTrocar, EqVaziaTecnico, EqVaziaAtleta                       |
| Treinos             | `/treinos`                 | EqTreinos, EqTreinosAtleta                                               |
| Tática              | `/tatica/<id>`             | EqOpcoes, EqQuemEstudou                                                  |
| Gravar              | por cima do editor         | EqMudou, EqMudouTreino, EqMudouCancelado, EqEditorSemSinal, EqOutraConta |
| Faixas das listas   | `/` e `/treinos`           | EqSemSinal, EqPendente, EqTiraram, EqNaoCoube                            |
| Levar para a equipe | `/levar?equipe=…&tatica=…` | EqTrazer, EqLevou, EqLevouParte, EqNomeComprido                          |
| Guardar a recebida  | `/recebida#<código>`       | EqGuardarOnde                                                            |

- **Faixa** é uma linha acima da lista, e a lista encolhe para ela caber. A de algo que espera envio é um botão.
- **"Estudaram 3 de 5"** conta todas as pessoas da equipe, também técnico e editores. Sem leitura nesta abertura não há
  número, nem uma estimativa: a linha vira "Quem estudou".
- **O painel do seletor** diz o que troca: "Ver táticas de" em Táticas, "Ver treinos de" em Treinos.
- **Um aviso de cada vez:** com faixa, mudança por enviar ou equipe vazia, "Deixe na tela inicial" espera. O cartão do
  tutorial só espera as duas últimas.
- **Quem estudou** começa por quem falta.
- **Em Levar**, vem marcado o que não pede escolha. Treino que já passou e tática que a equipe apagou vêm sem marca, com
  o motivo embaixo do nome.
- **Vídeo ainda não vai para a equipe**, porque o banco não o guarda. Com algum marcado, Levar diz que ele fica só no
  celular; "Guardar onde?" diz que a equipe vê a tática sem os vídeos.
- **A janela de quem não conseguiu gravar** diz em cada botão para onde vai o que a pessoa fez. Fechá-la volta à edição
  ou, na lista, deixa a mudança esperando na faixa.
- **Voltar a editar com mudança por enviar** pergunta antes: "Continuar a minha" ou "Descartar a minha", e descartar pede
  confirmação. Quem vem da faixa já escolheu, e segue direto.

Estados sem desenho, montados com as mesmas peças: equipe nunca aberta neste celular e sem internet; servidor com
defeito; tática apagada, permissão perdida, equipe cheia ou documento recusado na hora de gravar; sessão vencida; nada
a levar; treinos vazios; edição interrompida; quem mudou antes foi a própria pessoa; sair com mudança pendente;
continuar ou descartar a mudança; "Faltou baixar uma parte do app", ao salvar; "A equipe não abriu", quando o código dela não
chega.

Em EqNaoCoube o app tem um botão a mais, "Ver minhas táticas": quem está sem espaço precisa chegar às suas para apagar alguma.

## Capturas

Onde as telas da tática e da lista diferem, vale a primeira imagem: as outras são anteriores ao painel lateral.
A aba de opções e os botões de Aprender valem como estão nas duas primeiras imagens de "No app"; as demais
capturas são anteriores a eles.

![Sem rolagem: tática, treino, lista e painel lateral](design/sem-rolagem.webp)
![Quadra, peças e bola](design/quadra-e-pecas.png)
![Setas, controles e estados](design/setas-controles-estados.png)
![Táticas, Aprender e Treinar](design/taticas-e-treinar.png)
![Treinar: longe, pelo teclado e resultado](design/treinar-longe-teclado-resultado.png)
![Busca sem resultado, tática não encontrada e convite para instalar](design/avisos-e-convite-de-instalar.png)
![Editor, treinos e equipe](design/editor-treinos-equipe.png)
![Convite e instalação](design/convite-e-instalar.png)

## No app

O que já virou código, capturado da versão web, ao lado do desenho.

![Aprender, tocando sozinha e Opções: desenho e app](design/app/comparacao-tatica.webp)
![Treinar, resultado e 360 × 560: desenho e app](design/app/comparacao-treinar.webp)
![Lista e filtro: desenho e app](design/app/comparacao-lista.webp)
![Telas em 360 × 560](design/app/telas-pequenas.webp)
![Sem passos, avisos e Detalhes](design/app/estados.webp)
![Tática não encontrada: desenho e app](design/app/comparacao-avisos.webp)
![Quadra inteira: desenho e app](design/app/comparacao-quadra-inteira.webp)
![Defesa e escolha da parte: desenho e app](design/app/comparacao-quadra-defesa.webp)
![Editor na quadra inteira: desenho e app](design/app/comparacao-editor-inteira.webp)
![Partidas na quadra inteira: desenho e app](design/app/comparacao-partida-inteira.webp)
![Partes da quadra em telas ainda sem desenho próprio](design/app/partes-sem-desenho.webp)
![Escolher o tipo; a tela de criar é a de antes das partes: desenho e app](design/app/comparacao-editor-criar.webp)
![Novo tipo e copiar: desenho e app](design/app/comparacao-editor-tipo-e-copia.webp)
![Editor na quadra: desenho e app](design/app/comparacao-editor-quadra.webp)
![Folhas do editor: desenho e app](design/app/comparacao-editor-folhas.webp)
![Sem peça, teclado e falha ao salvar: desenho e app](design/app/comparacao-editor-estados.webp)
![Variantes no editor: desenho e app](design/app/comparacao-editor-variantes.webp)
![Compartilhar: desenho e app](design/app/comparacao-compartilhar.webp)
![Tática recebida: desenho e app](design/app/comparacao-recebida.webp)
![Opções da recebida: desenho e app](design/app/comparacao-recebida-opcoes.webp)
![Abrir link recebido: desenho e app](design/app/comparacao-colar-link.webp)
![Copiado, sem copiar, só ver e link alterado](design/app/estados-do-link.webp)
![Calendário e sem treinos: desenho e app](design/app/comparacao-treinos-calendario.webp)
![Marcar, roteiro e escolher táticas: desenho e app](design/app/comparacao-treinos-marcar.webp)
![Atividade, item e opções: desenho e app](design/app/comparacao-treinos-folhas.webp)
![Treino e cancelado: desenho e app](design/app/comparacao-treinos-treino.webp)
![Dia sem treino, dia, hora e copiar: desenho e app](design/app/comparacao-treinos-dia-e-hora.webp)
![Como usar, da lista a Treinar: desenho e app](design/app/comparacao-como-usar.webp)
![Como usar, criar um passo: desenho e app](design/app/comparacao-como-usar-criar.webp)

As demais estão em [design/app](design/app/).
