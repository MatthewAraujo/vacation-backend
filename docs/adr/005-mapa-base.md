# ADR 005 · Mapa base no MVP

16 de dezembro de 2026 · Aceita por Matthew

## Contexto

A [Especificação 0.2](https://claude.ai/artifact/L7Gmo1b9o8XJLbKe5RQY2d) previa um arquivo Protomaps no Cloudflare R2, lido pelo MapLibre. A web usa Leaflet com os tiles públicos do OpenStreetMap a partir do zoom 4 e Natural Earth abaixo disso. Migrar agora exigiria trocar a biblioteca do mapa, gerar o arquivo e criar conta e bucket no R2, sem ganho para o piloto.

## Decisão

Manter Leaflet com os tiles de tile.openstreetmap.org durante o desenvolvimento e o piloto. A fonte fica num único arquivo, [web/src/basemap.ts](../../web/src/basemap.ts), com URL, zoom máximo e crédito. Os dois mapas da web leem dele.

## Consequências

- A política de uso dos tiles do OpenStreetMap aceita tráfego baixo, exige crédito visível e não garante disponibilidade. O serviço pode bloquear quem usa demais.
- Rever antes da abertura ao público ou quando o tráfego crescer. As opções são um provedor de tiles com plano adequado ou o Protomaps, inclusive um recorte do Rio servido pelo próprio servidor.
- Trocar a fonte raster é editar basemap.ts. Trocar para tiles vetoriais exige substituir o Leaflet pelo MapLibre nos dois mapas.
- Agrupamento, busca e filtros não dependem do mapa base.
