# Contexto de continuidade

A web responsiva vem antes do app. O frontend responsivo está em web/ e usa a API real. O piloto começa no Rio com navegação global. [Decisões de produto](docs/produto-v0.1.md) e [referência do Quintal](docs/referencia-quintal.md).

## Estado atual

Piloto local com API NestJS, PostGIS, identidade, exploração pública e [contribuição](docs/tasks/contribuicao/README.md). A demo carrega 21 lugares com fotos de acervo. O banco é descartável. Usar apenas dados de teste. O Go permanece como legado.

[Índice ativo](TASK.md) · [Exploração](docs/tasks/exploracao/evidencias.md) · [Identidade](docs/tasks/identidade/README.md)

Antes do lançamento, validar Google e SMTP reais, designação de moderadores, políticas de exclusão e revisão, licenças do acervo, acessibilidade com leitor de tela, critérios de desempenho T06 e orçamento D10. Consultar a [ADR 004](docs/adr/004-contribuicao.md). Nenhuma credencial externa foi alterada.

## Etapa 2 · 16 de dezembro de 2026

Matthew confirmou NestJS e React. [Estado, evidências e decisões de contas](docs/tasks/contas/README.md). O cadastro persistente permanece fechado. A migração 004 faz parte da preparação do banco de teste. Os resultados anteriores de identidade são históricos.

Matthew aprovou RN-USR-09 a 13 em 16/12/2026. A etapa 2 exige 18 anos, confirmação antes de entrar, expurgo de pendências em 7 dias, usuário ASCII fixo de 3 a 20 caracteres e 14 dias para cancelar a exclusão. Lugares aceitos permanecem sem autoria.

A migração 005, a confirmação obrigatória e a limpeza diária pelo worker estão implementadas localmente. O dev.sh inicia o worker. A entrega não foi validada com PostgreSQL ou navegador nesta sessão. Ver [evidências da etapa 2](docs/tasks/contas/README.md).

## Continuidade em 16/12/2026

Etapa 2 validada no Aurora em 16/12/2026: integração em PostGIS e 13 cenários de navegador passaram. Faltam leitor de tela e revisão manual a 390 px. A execução integrada foi reunida em pnpm test:accounts em api/. Na sessão anterior, sem Docker, só havia evidências com persistência simulada.

[Etapa 3](docs/tasks/busca/README.md) iniciada pela busca de lugares, comum à exploração e à identificação de fichas existentes. Matthew decidiu em 16/12/2026 que as sugestões de lugares ficam na etapa 4. A etapa 3 cobre apenas a busca pública.

## Etapa 3 · 16 de dezembro de 2026

Pela Especificação 0.2, a etapa 3 é o Mapa: mapa base, agrupamento e busca de países e cidades. A busca pública faz parte dela. Matthew decidiu manter Leaflet com tiles do OpenStreetMap até a abertura ao público ([ADR 005](docs/adr/005-mapa-base.md)). A fonte dos tiles fica em web/src/basemap.ts.

A soma dos grupos confere em teste de integração. Matthew decidiu atualizar o resumo do mapa na hora: a migração 006 guarda por lugar a contagem e a capa, mantidas por gatilhos. Com 100 mil publicações, o p95 do mapa caiu de 576 ms para 82 ms. Ver [etapa 3](docs/tasks/mapa/README.md). Agrupamento a partir de 60 lugares, células de 60 px e lista de 20 itens seguem a especificação desde 16/12/2026.

## Etapa 1 · 16 de dezembro de 2026

CI e imagem da API e do worker estão prontos e testados localmente. A rotina de backup para o Aurora foi feita e depois removida: sem servidor nem dados reais, não tinha utilidade, e na Railway ela muda de forma. Ver [etapa 1](docs/tasks/base/README.md).

Em 16/12/2026 Matthew decidiu construir o app antes de publicar. Depois, a web vai para a Vercel e a API para a Railway ([ADR 006](docs/adr/006-hospedagem.md)). O Aurora não deve ser aberto à internet.

## Etapa 4 · 16 de dezembro de 2026

Importação do OpenStreetMap (pontos de visita, região metropolitana, atualiza o que não foi corrigido), aviso de nome parecido com pg_trgm e base aberta em GeoJSON. Ver [ADR 007](docs/adr/007-lugares.md) e [etapa 4](docs/tasks/lugares/README.md).
