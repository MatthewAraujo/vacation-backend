# Exploração pública · Fase ativa

[PRD da fase](../../PRD-exploracao.md) · [ADR de persistência](../../adr/002-leitura-geografica.md) · [Plano geral](../../roadmap.md)

**[Evidências e pendências](evidencias.md)** · T06 entregue com ordem provisória. T09 passou no Chromium e aguarda validação manual com leitor de tela e metas D10.

| Tarefa | Estado | Depende de |
|---|---|---|
| [T00 · Base geográfica](T00.md) | Concluída | — |
| [T01 · Contrato dos marcadores](T01.md) | Concluída | T00 |
| [T02 · Avaliar persistência geográfica](T02.md) | Concluída | T01 |
| [T03 · Esquema e amostra isolada](T03.md) | Concluída | T02 |
| [T04 · Leitor espacial e agrupamentos](T04.md) | Concluída | T03 |
| [T05 · Rota pública do mapa](T05.md) | Concluída | T04 |
| [T06 · Galeria e detalhe de grupos](T06.md) | Implementada, aguarda validação | T04 |
| [T07 · Busca geográfica](T07.md) | Concluída | T03 |
| [T08 · Páginas públicas](T08.md) | Concluída | T03 |
| [T09 · Validação integrada da fase](T09.md) | Parcial, API e navegador testados | T05, T06, T07, T08 |
