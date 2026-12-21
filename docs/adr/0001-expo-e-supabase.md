---
status: aceito
date: 2026-12-21
---

# ADR-0001: Expo no app e Supabase no lugar de um servidor próprio

## Contexto

App para celular, poucos usuários, um mantenedor, custo zero, com login Google, arquivos de áudio e
permissões por equipe. Pode ser unido a outros apps depois; o FuteLista já usa Expo.

## Opções

| Critério (peso)                  | Expo + Supabase | React + Vite + Supabase | Expo + FastAPI + Postgres |
| -------------------------------- | --------------- | ----------------------- | ------------------------- |
| Um código para web e celular (5) | 5               | 2                       | 5                         |
| Nada para manter no ar (5)       | 5               | 5                       | 1                         |
| Trocar de provedor depois (3)    | 4               | 4                       | 5                         |
| Leveza no navegador (2)          | 3               | 5                       | 3                         |
| **Total ponderado**              | **68**          | **57**                  | **51**                    |

## Decisão

Expo + Supabase. A distribuição começa por link (web instalável); as lojas usam o mesmo código.

**Medida certa:** servidor próprio seria exagero para poucos usuários; guardar tudo só no aparelho
seria pouco, porque o objetivo é a equipe compartilhar.

## Consequências

- Bom: login, arquivos e permissões prontos; desenvolvimento local com o mesmo Postgres.
- Ruim: a permissão vive em SQL e precisa de teste próprio. O plano gratuito pausa após uma semana
  sem uso e não faz backup por nós.

## Revisar se

A pausa atrapalhar a equipe, os arquivos passarem de 1 GB ou surgir regra que não caiba em SQL.
