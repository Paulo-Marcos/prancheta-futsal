# Execução

Um **controlador** distribui e confere; **executores** entregam por PR; um **auditor** que não viu o
código nascer aprova ou devolve. O controlador não escreve funcionalidade.

## Trilho de toda entrega

1. Issue com critério de aceite, arquivos do executor e skills.
2. Se tem tela: componente desenhado no Claude Design **antes** ([design.md](design.md)).
3. Branch e pasta de trabalho isoladas.
4. PR com _pedido → teste_ e, se tem tela, captura ao lado do desenho.
5. CI verde e auditoria independente.
6. Merge automático. Banco, login e permissão esperam o ok do Paulo.

Dois executores só trabalham ao mesmo tempo se não tocam os mesmos arquivos.

## Ondas

| Onda             | Entregas                                                                   | Paralelo? |
| ---------------- | -------------------------------------------------------------------------- | --------- |
| Fundação         | Repositório, CI, domínio da jogada                                         | feita     |
| Núcleo           | Banco e permissões · quadra e componentes base                             | sim       |
| Acesso e leitura | Login, equipe, convite · repositório e tela da tática                      | sim       |
| Criação          | Editor · calendário; depois vídeo e áudio                                  | sim       |
| Primeiro contato | Catálogo validado, equipe de exemplo, tutorial, Treinar, leitura sem sinal | parte     |
| Fechamento       | Acessibilidade, segurança, percurso completo, publicação do link           | não       |
