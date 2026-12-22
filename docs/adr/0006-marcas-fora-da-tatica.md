# 0006: As marcas da pessoa ficam fora da tática

**Situação:** aceita em 22/12/2026.

**Decisão.** O que a pessoa marca numa tática fica no aparelho, em chave própria, e nunca dentro dela. A chave
existir é a marca; o valor é a hora em que foi feita, e quem lê não depende dele.

| Marca      | Chave                   | No banco                                                       |
| ---------- | ----------------------- | -------------------------------------------------------------- |
| Já estudei | `prancheta:estudo:<id>` | Uma linha em `prancheta.estudo`, por pessoa: a linha é a marca |

**Por quê.**

- A tática de exemplo não está guardada no aparelho, e também se marca.
- O formato da tática não muda: o que já está guardado abre igual, e link, cópia e edição não levam a marca.
- Uma chave por marca: duas abas marcando ao mesmo tempo não apagam uma o que a outra fez.

**Consequências.**

- O app de antes destas chaves não as lê, porque só varre `prancheta:tatica:`, `prancheta:tipo:` e
  `prancheta:treino:`. Ele mostra tudo sem marca e não estraga nada.
- Quando houver login, cada chave vira uma gravação no banco para quem entrou. O id de exemplo não é de nenhuma
  equipe: a marca dele só sobe se o exemplo virar tática dela.
