# 0004: A tática inteira vai dentro do link

**Situação:** aceita em 22/12/2026.

**Decisão.** Compartilhar gera `/recebida#<código>`, e o código é a tática inteira. Não há servidor, conta
nem prazo. O navegador não envia ao site o que vem depois de `#`.

O código só tem letras e números, que nenhum aplicativo de mensagem corta ou formata:

| Parte    | Letras | Para quê                                                                   |
| -------- | ------ | -------------------------------------------------------------------------- |
| versão   | 1      | O app antigo diz "atualize", em vez de "estragado"                         |
| tamanho  | 3      | Separa o link cortado do alterado e dispensa o que a mensagem colou no fim |
| soma     | 6      | CRC-32: nenhuma letra trocada passa                                        |
| conteúdo | resto  | A tática, comprimida                                                       |

As três primeiras partes são iguais em toda versão.

| Versão | O que leva                   | Quando se escreve              |
| ------ | ---------------------------- | ------------------------------ |
| 1      | A tática, sempre de ataque   | Tática de ataque               |
| 2      | O mesmo, e a parte da quadra | Tática de defesa ou de inteira |
| 3      | O mesmo, e os vídeos         | Tática com vídeo               |

Escreve-se sempre a mais antiga em que a tática cabe inteira. A de ataque sem vídeo continua na versão 1: o link
fica igual, letra por letra, e abre em qualquer app já instalado. Quem recebe um link de versão mais nova num app
antigo lê "Seu app é mais antigo que o link" e o pedido para atualizar. O app novo lê todas. O vídeo que não vale fica
de fora sozinho ([ADR 0010](0010-videos-so-por-link.md)).

**Por quê.** A compressão é própria (`src/dominio/link/compressao.ts`) porque uma tática tem pouco texto para
um compressor comum aprender: ela já parte de um vocabulário de futsal e sabe que campo vem a seguir. Com o
endereço do site, os quatro exemplos de ataque dão de 270 a 524 letras; os três com os dez em quadra, na defesa e na
inteira, de 624 a 708, porque quase todos se movem a cada passo. Uma tática de 4 variantes com 8 passos e todos os
textos cheios dá perto de 4.700. Em bytes, antes de virar letras, fica menor que deflate e brotli em todos os
casos medidos, sem dependência nova.

**Consequências.**

- Link enviado não se desfaz nem se atualiza: quem recebeu tem a versão daquele dia.
- Mudar o formato, os números da compressão ou uma palavra de `vocabulario.ts` muda o que os links antigos
  dizem. Isso pede uma versão nova **e** a leitura da antiga ao lado. O teste com um link gravado acusa.
- **Campo novo na tática** (na variante, no desenho ou no passo) exige `VERSAO_DO_LINK` nova e a leitura da
  antiga. Sem isso ele some em quem recebe, sem aviso. `link.test.ts` lista os campos um a um e deixa de
  compilar quando surge outro.
- O id da tática vai no link, e ele começa pela hora em que ela foi criada. Quem souber ler o código descobre
  esse dia e hora; nada mais sobre a pessoa ou o aparelho vai junto.
- O texto recebido perde caracteres de controle e marcas de inversão de direção, e nome que não se vê é
  recusado. Isso acontece na leitura do link, antes da conferência. O que já está no aparelho abre como está e
  sai limpo ao ser salvo ou compartilhado, com "Sem nome" ou "Sem tipo" onde não sobra nada para ver
  (`src/dominio/tatica/limparTatica.ts`).
- O link é dado de fora. Tudo passa também pela conferência usada na leitura do aparelho, com limites antes de
  alocar, e a guardada recebe id novo: um link nunca escreve por cima do que existe. O id de quem criou fica em
  `origem`, só para reconhecer uma versão nova da mesma tática.
- As posições vão em centímetros inteiros, como o editor já as grava.
- No iPhone o link abre no Safari, que guarda separado do app da tela inicial. Por isso a lista tem "Abrir link
  recebido", que aceita a mensagem inteira.
- O app das lojas aponta para o endereço do site, escrito em `src/infraestrutura/aparelho/compartilhar.ts`.
  Trocar de domínio inclui trocar essa linha.
