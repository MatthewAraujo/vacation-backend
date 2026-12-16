# ADR 007 · Lugares: importação do OpenStreetMap e aviso de duplicado

16 de dezembro de 2026 · Aceita

## Importação

Decisões de Matthew:
- **O que importar:** pontos de visita. São atrações, mirantes, museus, galerias, teatros, centros culturais, patrimônio histórico, igrejas tombadas, praias, picos, cachoeiras, grutas, parques, reservas e trilhas. Ficam de fora comércio, restaurantes e hospedagem.
- **Área:** os 22 municípios da Região Metropolitana do Rio de Janeiro, conforme a Lei Complementar estadual 184/2018.
- **Reimportação:** atualiza nome, contexto e posição, a menos que um moderador já tenha aprovado uma correção (`corrected_at`). Quando um lugar some do OSM, ele sai do ar só se não tiver publicações, e volta se reaparecer.

A regra de cada categoria está em [api/db/osm.cjs](../../api/db/osm.cjs).

O processo tem dois passos:
1. `pnpm osm:fetch` baixa do Overpass um arquivo, que fica fora do git.
2. `pnpm osm:import` grava o arquivo no banco numa transação.

Separar os passos permite repetir a gravação e testá-la sem rede. A chave de cada lugar é o `osm_id` (`node/123`), único no banco, então repetir a importação não cria lugar em dobro.

Se o arquivo trouxer menos de 80% dos lugares ativos, a gravação é recusada, salvo com `--force`. O Overpass às vezes devolve respostas incompletas, e isso tiraria do ar a base inteira.

Pela RN-PLC-13, o lugar importado aparece na busca e na hora de publicar, mas só entra no mapa com a primeira publicação. O mapa já exige publicação ou foto de acervo, então não houve mudança nele.

## Aviso de duplicado (RN-PLC-11)

Para decidir se dois nomes são parecidos, a regra tira acentos e maiúsculas (`unaccent`) e compara trechos de 3 letras (`pg_trgm`), com corte de semelhança 0,5. A comparação vale só entre lugares no ar e sugestões pendentes a até 50 m.

As duas extensões vêm com o PostgreSQL. Ficaram de fora:
- **Elasticsearch:** é mais um serviço para manter.
- **Full Text Search do PostgreSQL:** compara palavras inteiras e não pega erros de digitação nem variações de grafia.

O aviso não bloqueia. Quem sugere vê os lugares parecidos e pode enviar mesmo assim. A sugestão chega ao moderador com a lista de possíveis duplicados, e o moderador decide; a aprovação não é mais barrada pelo nome.

Revisar o corte de 0,5 com os dados reais da importação.

## Base aberta

`GET /data/places.geojson` devolve os lugares no ar com nome, contexto, ponto, categorias, origem e `osm_id`, sob a ODbL. Contas, publicações, fotos e quem sugeriu ficam de fora, como manda a Especificação 0.2. O link fica na tela "Sobre", e a página de um lugar importado mostra o crédito ao OpenStreetMap.

Um advogado ainda precisa confirmar essa separação antes do lançamento.

## Fora desta etapa

Ficam para a etapa 7 (moderação):
- unir lugares duplicados;
- ponto público separado do exato em áreas sensíveis;
- campo "sugerido por".
