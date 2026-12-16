# Etapa 3 · Mapa

16 de dezembro de 2026 · Critério 1 atendido, critério 2 reprovado

Pela [Especificação 0.2](https://claude.ai/artifact/L7Gmo1b9o8XJLbKe5RQY2d), a etapa 3 entrega mapa base, agrupamento e busca de países e cidades. Ela fica pronta quando a soma dos grupos é igual ao total da região e 95% das consultas respondem em menos de 300 ms com 100 mil publicações.

A [busca pública](../busca/README.md) faz parte desta etapa. A busca de lugares importados do OpenStreetMap e as sugestões de lugares ficam na etapa 4. O mapa base segue a [ADR 005](../../adr/005-mapa-base.md): Leaflet com tiles do OpenStreetMap até a abertura ao público.

## Critério 1 · Soma dos grupos

[api/test/integration/map-totals.spec.ts](../../../api/test/integration/map-totals.spec.ts) gera 600 lugares com sorteio reproduzível em duas áreas, uma delas cruzando 180°. Inclui lugares ocultos, publicações ocultas, acervo e categoria. Os totais esperados são calculados no próprio teste, sem SQL.

- Em 5 janelas, 8 zooms e 2 filtros, a soma de publicações e de lugares de acervo dos grupos é igual ao total da região.
- A lista paginada conta os mesmos lugares da região.
- Aproximar o mapa só divide grupos.

O teste passou em PostGIS descartável. Ao alterar de propósito a contagem do agrupamento, ele falhou com "esperado 93, veio 265".

## Critério 2 · Tempo com 100 mil publicações

`pnpm bench:map` em api/ carrega 20 mil lugares (16 mil no Rio) e 100.002 publicações públicas. Mede 400 janelas de tela de 1440 × 900 px: 75% no Rio, entre os zooms 10 e 16, e 25% no mundo, entre 0 e 5. Um quarto delas usa filtro de categoria. Banco limitado a 1 CPU e 768 MiB.

| Consulta | p50 | p95 | Máximo |
|---|---:|---:|---:|
| Mapa | 64 ms | 576 ms | 785 ms |
| Lista | 68 ms | 603 ms | 628 ms |

O p95 do mapa passa de 300 ms. Do zoom 13 em diante, ele fica abaixo de 90 ms. Com o Rio inteiro na tela (zooms 10 e 11) ou o mundo (zooms 0 a 2), passa de 500 ms. A soma dos grupos do mundo conferiu com 100.002 publicações.

A causa está na view discovery. Para cada lugar da janela, ela conta as publicações públicas e escolhe a capa na hora, passando pela visibilidade do autor e pelas fotos. Com 16 mil lugares, a consulta lê cerca de 930 mil páginas do cache.

## Pendente

Guardar por lugar a contagem de publicações públicas e a capa, em vez de recalcular a cada consulta. A forma depende de quanto atraso é aceitável entre uma mudança e o mapa: gatilhos mantêm o resumo exato, e uma view materializada atualizada periodicamente é mais simples, mas atrasa. Aguarda decisão de Matthew.

Também diverge da especificação o limite de 60 lugares abaixo do qual cada lugar vira um marcador. Hoje o agrupamento é sempre por célula de cerca de 64 px. A lista carrega 24 itens por vez no lugar de 20.
