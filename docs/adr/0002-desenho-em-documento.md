---
status: aceito
date: 2026-12-21
---

# ADR-0002: tabelas para o que se relaciona, documento para o desenho

## Contexto

Pessoas, papéis, treinos e táticas são cruzados o tempo todo ("quais treinos usam esta tática?"). O
desenho de uma variante é sempre lido e gravado inteiro; ninguém consulta "onde estava o pivô no
passo 3".

## Decisão

- Tabelas normalizadas para tudo que se relaciona, num schema próprio, `prancheta`. Só `perfil`
  referencia o login do Supabase: é o único ponto a mexer numa troca de provedor.
- O desenho é JSONB em `variante.desenho`, com número de versão, em metros da quadra.
- `lerDesenho` valida ao ler; o banco confere versão, formato básico e tamanho ao gravar.
- Variante guarda a jogada inteira, copiada até o passo em que a defesa reage. Corrigir o começo da
  principal não altera as variantes: preferimos repetir a surpreender.

## Alternativa rejeitada

Uma linha por peça e por passo: uma variante de 6 passos com 9 peças passaria de 50 linhas
regravadas a cada ajuste, sem consulta que se beneficie disso.

## Consequências

- Bom: gravar é atômico, copiar é trivial, mudar de banco leva um campo JSON.
- Ruim: mudar o formato exige subir a versão e converter na leitura.
