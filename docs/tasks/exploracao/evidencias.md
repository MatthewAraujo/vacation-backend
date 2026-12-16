# Validação da exploração pública

**Resultado** — A leitura do backend passou em ambiente isolado. A integração web foi exercitada no Chromium. Não houve acesso a serviços de produção, importação em massa ou publicação externa.

## Reprodução e cobertura

Em api/, rodar pnpm check, pnpm test, pnpm test:integration e pnpm bench. A integração compila o projeto, aplica a migração em banco vazio, repete a carga, executa a [jornada HTTP](../../../api/scripts/smoke.cjs) e roda os [testes de integração](../../../api/test/integration/read.spec.ts) em ordem embaralhada. Cada resposta 200 verificada pelo auxiliar de integração passa pelo schema do OpenAPI. O teste de falha indisponibiliza a view somente dentro do banco descartável.

| Tarefa | Evidência |
|---|---|
| T02 | [Comparação de adaptadores](../../adr/002-leitura-geografica.md) e [planos](../../adr/002-benchmark.txt). |
| T03 | [SQL](../../../api/db/migrations/001_read.sql), [carga sintética](../../../api/db/seed.sql), teste de referência inválida e segunda carga sem duplicação. |
| T04–T05 | MapReader, consultas parametrizadas, agrupamentos, antimeridiano e erros HTTP. [Planos da consulta](../../adr/002-read-plans.txt). |
| T06 | Contrato e execução de galeria paginada, atribuição, detalhe de célula e capa. Ordem e seleção de foto de acervo provisórias. |
| T07 | Busca local de região, homônimos e grafias internacionais. A amostra não garante cobertura mundial. |
| T08 | Fichas e relatos públicos, fotos ordenadas e datas parciais. A API deixa de fornecer a URL quando o conteúdo é ocultado. Revogação no armazenamento externo ainda depende da fase de mídia. |
| T09 | 19 testes locais, 20 de integração e jornada compilada. Sete testes adicionais de navegador no frontend real. |

## Resultados de M01–M14

| Cenários | Evidência e pendência |
|---|---|
| M01, M03, M08 | Teste com 120 relatos no museu e um no café, dez fotos no relato do café e duas categorias. Verificados os totais 121, 1 e 120 após proteção. |
| M02 | A API distingue os dois lugares coincidentes por cell. O teste móvel abre um agrupamento. |
| M04 | A API devolve cada área e filtro solicitados. O teste de troca rápida de filtro confirmou o descarte da resposta anterior. |
| M05 | Homônimos, países, cidade, bairro e ficha sem foto cobertos na busca. Seleção e centralização validadas via busca pelo Rio. |
| M06, M12, M13, M14 | Testes de datas, reordenação de fotos, edição, retirada da capa e perda do último relato. Conferir a atualização das imagens nos dois layouts. |
| M07, M10, M11 | Paginação, filtro e retorno ao mesmo resultado HTTP verificados. Posição, foco, alternância de vistas e filtros exercitados no navegador. |
| M09 | Janela cruzando 180° inclui os dois lados e o ponto no meridiano uma vez. Limite leste inclusivo também testado. |

## Medições locais

Banco limitado a 1 CPU e 768 MiB. Base da demonstração acrescida de 10 mil lugares sintéticos com acervo. Mediana de cinco requisições HTTP sequenciais após uma de aquecimento. Tamanho do corpo antes de compressão, sem imagens. Galeria limitada à primeira página. Valores da execução registrada em [planos](../../adr/002-read-plans.txt).

| Área | Mapa (ms) | Bytes | Galeria (ms) | Bytes |
|---|---:|---:|---:|---:|
| Mundo | 59,28 | 323 | 68,38 | 4847 |
| Densa | 57,23 | 152 | 67,95 | 4832 |
| Vazia | 1,00 | 14 | 0,93 | 30 |
| Antimeridiano | 1,06 | 117 | 0,99 | 969 |

Uma atualização densa com galeria transferiu 4.984 bytes de JSON. Mil atualizações iguais dariam 4,984 MB decimais, sem fotos, mapas de base, cabeçalhos ou outras chamadas. Não há estimativa monetária validada. Faltam metas D10, tráfego, preços de armazenamento e mapas e medições sob concorrência. O teste mundial usa a mesma amostra pequena e não representa carga planetária.

## Validação web

[Desktop](../../preview/desktop.jpg) · [Celular](../../preview/celular.jpg) · [Galeria](../../preview/galeria.jpg) · [Testes](../../../web/tests/explore.spec.ts)

O Chromium exercitou a busca por teclado, Rio de Janeiro, agrupamento, alternância entre mapa e galeria, grade e lista, filtro, retorno de foco, posição de rolagem, crédito, área vazia, resposta tardia e recuperação de erro. O axe não apontou violações nas verificações automatizadas WCAG A/AA executadas. A navegação de fotos de um relato usa um substituto HTTP apenas no teste. A demo expõe acervo real e não simula pessoas.

## Saída ainda pendente

Faltam teste manual com leitor de tela, homologação de T06, orçamento e metas de desempenho de D10. O catálogo de demonstração não substitui a revisão para lançamento público. A fase segue aberta.
