# 0010: Vídeo é só um link, de uma lista fechada de sites

**Situação:** proposta em 23/12/2026.

**Decisão.** A tática guarda até 5 vídeos em `videos?: { url, nome? }[]`. O app não hospeda, não toca e não mostra
miniatura: um toque abre o site em outra aba, que não enxerga o app nem de onde veio. Antes do toque, nenhum site
fica sabendo de nada.

Só valem endereços `https` destes sites, iguais letra por letra a um da lista em `src/dominio/tatica/videos.ts`:

| Site         | Endereços                                                   |
| ------------ | ----------------------------------------------------------- |
| YouTube      | `youtube.com`, `www.`, `m.`, `music.` e `youtu.be`          |
| Instagram    | `instagram.com`, `www.` e `m.`                              |
| TikTok       | `tiktok.com`, `www.`, `m.`, `vm.` e `vt.`                   |
| Facebook     | `facebook.com`, `www.`, `m.`, `web.`, `pt-br.` e `fb.watch` |
| Vimeo        | `vimeo.com`, `www.` e `player.`                             |
| Google Drive | `drive.google.com`                                          |
| Google Fotos | `photos.google.com` e `photos.app.goo.gl`                   |

**Por quê.** Uma tática recebida é escrita por qualquer um, e o cartão dela diz "Abre no YouTube". Com qualquer site
valendo, seria uma porta para golpe com a cara do app. Por isso também ficam de fora:

- usuário, senha e porta no endereço, letra parecida e barra invertida;
- o que não se vê, e todo sinal que um endereço não usa;
- as páginas desses sites que levam a outro (`youtube.com/redirect`, `l.facebook.com`), pedem senha ou baixam arquivo, e
  qualquer link com outro endereço dentro.

A conferência é uma só, para o que se digita, o que se lê do aparelho e o que chega por link. Ela lê o endereço à mão:
o `URL` do React Native no Android e no iPhone não segue o padrão, e aceitaria o que o navegador lê de outro jeito.

**Consequências.**

- **Vídeo que não passa fica de fora sozinho**, no aparelho e no link: a tática abre com os outros. Recusar o link
  inteiro faria uma tática boa não abrir por causa de um site que só o app mais novo conhece. Já passar do número ou do
  tamanho que o app escreve recusa o link: isso só acontece em link feito para travar.
- Site novo na lista não muda o formato do link. Quem está num app antigo vê a tática sem aquele vídeo.
- Um link encurtado pelo próprio site (`youtu.be`, `vm.tiktok.com`, `photos.app.goo.gl`) abre o que o site quiser. O app
  confia no site, não no vídeo: ele pode ter saído do ar ou pedir login.
- Ao guardar, o app tira do link o que o site põe para saber quem mandou (`si`, `igsh`, `fbclid`).
- Colar aceita a mensagem inteira, sem `https` ou com `http`, que vira `https`. Vale o primeiro link que serve.
- **A equipe ainda não guarda vídeo.** Nela o campo não aparece, e levar uma tática avisa que os vídeos ficam no celular.
  Falta a mudança no banco.

**Prova no navegador**, fora do portão pelo mesmo motivo do [ADR 0005](0005-abrir-sem-internet.md):

```
node tests/navegador/provar-videos.mjs <exportação> [pasta das telas]
```
