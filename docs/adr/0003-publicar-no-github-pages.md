# 0003: Publicar o link no GitHub Pages

**Situação:** aceita em 22/12/2026.

**Decisão.** O app web sai no GitHub Pages, em `/prancheta-futsal/`, pelo próprio CI: só a `main`, e só
depois de testes e exportação verdes. A primeira entrega guarda os dados no aparelho; o Supabase entra
depois.

**Por quê.** É gratuito, não pede conta nova e o site é só arquivo estático.

**Consequências.**

- Endereço fixo no código precisa respeitar a pasta do site. `scripts/preparar-web.mjs` reprova o CI
  quando um link sai quebrado.
- Rota sem arquivo exportado, como a de uma tática criada no aparelho, abre pela `404.html`. O app
  funciona, mas a resposta HTTP é 404, e a prévia do link compartilhado é genérica.
- Mudar para domínio próprio é trocar `baseUrl` no `app.json`. Os dados guardados no navegador são por
  endereço: antes da troca, é preciso levá-los.
