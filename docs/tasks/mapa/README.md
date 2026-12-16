# Etapa 3 · Mapa

16 de dezembro de 2026 · Critérios 1 e 2 atendidos

Pela [Especificação 0.2](https://claude.ai/artifact/L7Gmo1b9o8XJLbKe5RQY2d), a etapa 3 entrega mapa base, agrupamento e busca de países e cidades. Ela fica pronta quando a soma dos grupos é igual ao total da região e 95% das consultas respondem em menos de 300 ms com 100 mil publicações.

A [busca pública](../busca/README.md) faz parte desta etapa. A busca de lugares importados do OpenStreetMap e as sugestões de lugares ficam na etapa 4. O mapa base segue a [ADR 005](../../adr/005-mapa-base.md): Leaflet com tiles do OpenStreetMap até a abertura ao público.

## Critério 1 · Soma dos grupos

[api/test/integration/map-totals.spec.ts](../../../api/test/integration/map-totals.spec.ts) gera 600 lugares com sorteio reproduzível em duas áreas, uma delas cruzando 180°. Inclui lugares ocultos, publicações ocultas, acervo e categoria. Os totais esperados são calculados no próprio teste, sem SQL.

- Em 5 janelas, 8 zooms e 2 filtros, a soma de publicações e de lugares de acervo dos grupos é igual ao total da região.
- A lista paginada conta os mesmos lugares da região.
- Aproximar o mapa só divide grupos.

O teste passou em PostGIS descartável. Ao alterar de propósito a contagem do agrupamento, ele falhou com "esperado 93, veio 265".

## Critério 2 · Tempo com 100 mil publicações

`pnpm bench:map` em api/ carrega 20 mil lugares (16 mil no Rio) e 100.002 publicações públicas. Mede 400 janelas de tela de 1440 × 900 px: 75% no Rio, entre os zooms 10 e 16, e 25% no mundo, entre 0 e 5. Um quarto delas usa filtro de categoria. Banco limitado a 1 CPU e 768 MiB. O script falha se o p95 do mapa passar de 300 ms.

| Consulta | p50 | p95 | Máximo |
|---|---:|---:|---:|
| Mapa, antes | 64 ms | 576 ms | 785 ms |
| Mapa, depois | 14 ms | 82 ms | 105 ms |
| Lista, depois | 14 ms | 97 ms | 203 ms |

A soma dos grupos do mundo conferiu com as 100.002 publicações.

### O que mudou

- **Resumo por lugar ([migração 006](../../../api/db/migrations/006_place_summary.sql)).** A view discovery recalculava, para cada lugar da janela, a contagem de publicações públicas e a capa. Com o Rio inteiro na tela eram 16 mil cálculos. Agora a tabela place_summary guarda os dois valores. Gatilhos em publicações, fotos e contas a atualizam na mesma transação da mudança, como Matthew decidiu em 16/12/2026. Uma trava por lugar, dividida em 256 faixas, garante que duas publicações simultâneas no mesmo lugar sejam contadas.
- **Filtro de categoria.** O SQL tinha "sem filtro OU tem a categoria". Com o resumo, essa forma levou o planejador a comparar cada lugar com todos os resumos, com consultas de 2 s no mundo filtrado. Cada caso agora tem o próprio SQL.

### Atualização na hora

[api/test/integration/summary.spec.ts](../../../api/test/integration/summary.spec.ts) confere, logo após cada mudança, o mapa e a lista: publicar, ocultar, remover fotos, trocar a capa, reordenar fotos, mover publicação de lugar, pedir e cancelar exclusão de conta e duas publicações simultâneas no mesmo lugar. Depois de cada caso, o resumo inteiro é comparado com o cálculo direto da view public_post. Sem a trava, o teste de publicações simultâneas falha.

## Agrupamento e lista

Matthew decidiu seguir a especificação em 16/12/2026.

- Até 60 lugares na região, depois de filtros e visibilidade, cada lugar volta como marcador próprio. Acima disso, os lugares são agrupados em células de 60 px. [grouping.spec.ts](../../../api/test/integration/grouping.spec.ts) cobre 60 contra 61 lugares, lugares ocultos e filtrados fora da conta e a lista de cada grupo. Um teste de domínio confere a célula de 60 px em vários zooms.
- A lista carrega 20 lugares por vez. Na demonstração, com 21 lugares, a primeira página mostra 20 e o botão Carregar mais traz o último.
- Como a demonstração fica abaixo de 60 lugares, o mapa dela não mostra grupos. O cenário de navegador do grupo usa uma resposta simulada do mapa.
- Lugares no mesmo ponto, numa região com até 60 lugares, viram marcadores sobrepostos. A galeria continua listando todos.

Com as duas mudanças, `pnpm bench:map` mediu p95 de 87 ms no mapa e 99 ms na lista.
