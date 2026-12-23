# 0007: O id vem do aparelho, e toda gravação leva a revisão

**Situação:** aceita em 22/12/2026. O banco ainda não foi aplicado em nenhum projeto.

**Contexto.** O app já guarda táticas e treinos no aparelho, cada um com um id sorteado ali. Com a equipe,
eles sobem, várias pessoas passam a editar a mesma tática, e a rede do ginásio cai no meio de um pedido.

## Decisão

1. **O id do aparelho é o id no banco**, em texto, e a chave é sempre `(equipe_id, id)`. O da variante e o
   do item (`variante-1`, `item-1`) só são únicos dentro da tática e do treino, e a chave deles leva os três.
2. **Grava-se o documento inteiro, por função**, com a revisão de onde a edição partiu. Não é a atual?
   `mudou_no_servidor`, e nada muda. É igual ao que já está lá, até na ordem das
   peças? Sucesso, sem mexer em nada.
3. **O que não voltaria igual não entra.** Depois de gravar, a função remonta o documento e compara com o que
   chegou. Um campo que o banco ainda não conhece é recusado, em vez de sumir, também dentro do desenho e da capa.
4. **O aparelho relê a equipe inteira** a cada abertura e guarda a cópia. Não há registro de apagadas.

## Por quê

**Id do aparelho.** Subir de novo não duplica, o roteiro continua apontando para a tática certa, e a mesma
tática cabe em duas equipes. Quem usa o id de outra equipe cria uma tática na sua, como com qualquer id novo:
não descobre se ele existe em outro lugar. Um uuid do servidor exigiria trocar o id em cada treino ao subir, e
saber o que já subiu.

**Revisão sorteada, e não contada.** Uma tática apagada e criada de novo com o mesmo id recomeçaria em 1, e
quem tivesse a "1" antiga gravaria por cima sem saber.

**Função com a permissão do dono do banco (`security definer`), e não a de quem chama.** Com a de quem chama, a
pessoa precisaria poder escrever nas tabelas, e então poderia escrever nelas direto, sem revisão: a promessa
de não sobrescrever dependeria do app. Assim ninguém tem concessão de escrita em tática, variante, treino e
item, e a função é o único caminho. O preço é que a RLS não vale lá dentro: `abrir_edicao`, a primeira linha
das três funções que gravam, confere o papel, e os testes passam cada uma por todos os papéis. Ler continua
com a permissão de quem chama, e aí a RLS vale.

**Uma fila por equipe.** `abrir_edicao` também trava a linha da equipe até o fim do pedido. São poucos
editores e gravações de milésimos; em troca, "comparar e depois escrever" e "conferir o uso e depois apagar"
dispensam qualquer outro cuidado.

**Reler tudo.** Medido com 60 táticas:

| Conteúdo                                         | Em texto | Comprimido na rede |
| ------------------------------------------------ | -------- | ------------------ |
| Do tamanho das de exemplo                        | 109 kB   | 9 kB               |
| Sorteadas, até 3 variantes com 6 passos e textos | 145 kB   | 34 kB              |

Uma lista sem os desenhos pouparia poucos kB e pediria um pedido a mais em cada abertura de tática, que
precisa funcionar sem internet. E o que não veio na releitura foi apagado: não é preciso contar isso à parte.

## Consequências

- **Roteiro sem chave para a tática.** Ele também aponta para as de exemplo, que moram no app, e guarda o nome
  para dizer o que falta. Quem impede apagar tática usada é um gatilho.
- **Campo novo na tática ou no treino** exige migração antes do app que o grava. Sem ela, gravar falha com
  `documento_invalido`. É de propósito.
- `src/dominio/jogada/validarDesenho.ts` tem um espelho no banco, `desenho_valido`. O que um editor grava, a
  equipe inteira abre, então o banco recusa o mesmo que o app. Mudou um, muda o outro: o teste compara os dois.
- O desenho é `json`, e não `jsonb`, que reordena as chaves: a ordem das peças é a em que elas se cobrem.
- Arquivar não muda a revisão: não atrapalha quem está editando.
- Repetir um pedido antigo depois de alguém gravar outra coisa devolve `mudou_no_servidor`, mesmo que o pedido
  tenha chegado da primeira vez. Nada se perde; a pessoa vê a versão atual.

## Revisar se

Uma equipe passar de 300 táticas. A saída já existe: ler só `id` e `revisao` da tabela e buscar as que mudaram.
