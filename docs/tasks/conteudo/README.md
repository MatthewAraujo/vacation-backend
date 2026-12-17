# Etapa 8 · Conteúdo inicial

17 de dezembro de 2026 · Critérios atendidos. O download de 17/12 trouxe 390 fotos de 150 lugares e 111 resumos da Wikipédia, de 20 bairros. O acompanhamento está no Linear, na milestone "8 · Conteúdo inicial" do projeto Vacation · MVP.

| Critério | Evidência |
|---|---|
| Toda foto mostra autor, licença e fonte (MAT-88) | [commons.spec.ts](../../../api/test/domain/commons.spec.ts): só passam domínio público, CC0, CC BY e CC BY-SA, e foto sem autor fica de fora. [archive.spec.ts](../../../api/test/integration/archive.spec.ts): a página do lugar traz autor, licença e link do Commons de cada foto, conforme o contrato. |
| Nenhum perfil fictício existe | commons.spec.ts confere que nenhum arquivo de banco, fora da semente da suíte de testes, cria perfil. O único que cria é o gatilho do cadastro real. A demonstração não carrega a semente. |
| Lugares enriquecidos com Wikidata, Commons e Wikipédia (MAT-89) | archive.spec.ts: a importação do OSM guarda a ligação com o Wikidata; a página do lugar traz o resumo com link e licença. No navegador, [explore.spec.ts](../../../web/tests/explore.spec.ts). |

## Decisões de Matthew em 16/12/2026

- **Licenças:** domínio público, CC0, CC BY e CC BY-SA. Ficam fora NC (não comercial) e ND (sem alteração), porque o app redimensiona as fotos e pode ter uso comercial.
- **Escolha das fotos:** pela ligação com o Wikidata. Entram a imagem principal do item (P18) e até 2 fotos da categoria do Commons dele (P373). Lugar sem Wikidata fica sem foto; fotos só por proximidade não entram.
- **Resumo:** primeiro parágrafo do artigo da Wikipédia em português, com link e licença CC BY-SA, separado dos relatos da comunidade.
- **Arquivos:** baixados sob demanda, fora do git. O repositório guarda só o código e as 21 fotos do catálogo da demonstração.
- **Mapa:** um lugar com foto de acervo aparece no mapa como acervo, mesmo sem publicação. A view discovery já fazia isso; a regra RN-PLC-13 passa a valer para "primeira publicação ou foto de acervo".

## Como usar

```bash
cd api
pnpm osm:fetch        # se ainda não baixou: lugares do OSM em db/osm/rio.json
pnpm osm:import       # grava os lugares e a ligação com o Wikidata
pnpm archive:fetch    # baixa fotos e resumos para db/archive/commons
pnpm archive:import   # grava no banco, em até 1280 px e sem metadados
```

A demonstração (`dev.sh`) roda os dois imports se os arquivos existirem.

## Como funciona

- **Uma foto, um lugar:** a foto principal de um item fica com o primeiro lugar daquele Wikidata; uma foto de categoria não entra se já for de outro lugar. Isso evita a foto do Corcovado aparecer na categoria do Teleférico, por exemplo.
- **Contato:** o user-agent leva a URL do repositório, como pede a política da Wikimedia (decisão de Matthew em 17/12). Sem contato, o Commons respondia 429 sem parar. Os pedidos saem um a cada 1,5 s.

- **Área:** bairros oficiais do Centro, de Santa Teresa e da Zona Sul (AP 2.1), lidos do OSM pelo nome. A lista está em [commons.cjs](../../../api/db/commons.cjs).
- **Ligação:** a importação do OSM passa a guardar a etiqueta wikidata em place.wikidata ([migração 011](../../../api/db/migrations/011_wiki.sql)). Se a etiqueta sair do OSM, a ligação sai também.
- **Download:** um pedido por vez aos servidores da Wikimedia, com o parâmetro maxlag e espera quando pedem calma. As fotos vêm já como miniatura de 1280 px do próprio Commons.
- **Importação:** cada foto vira um item de acervo com id derivado do título no Commons, então repetir não duplica. Fotos que saíram do arquivo saem do banco. A imagem é reprocessada (rotação, até 1280 px, JPEG) sem EXIF nem GPS.
- **Crédito:** o autor vem do campo Artist do Commons, sem HTML. A licença aparece com link para o texto da Creative Commons.

## Verificação

- **Testes de mutação:** cinco mudanças deliberadas, todas pegas pelos testes.
  - Aceitar licença NC.
  - Gravar a foto sem reduzir.
  - Manter fotos que saíram do acervo.
  - Não atualizar a ligação com o Wikidata.
  - Manter os metadados da foto.
- **Suítes:** 68 testes de integração (três ordens diferentes), 16 cenários de navegador.

## Limitações conhecidas

- Foto escolhida pela categoria do Commons pode mostrar um detalhe do lugar em vez da vista principal. A moderação pode ocultar o lugar, mas ainda não há como esconder uma única foto de acervo.
- Lugares duplicados no OSM com o mesmo Wikidata (como Museu da República e Palácio do Catete) ganham fotos diferentes da mesma categoria e aparecem como dois marcadores. A moderação pode uni-los (etapa 7).
- O resumo e as fotos ficam como estavam no download. Para atualizar, rode de novo archive:fetch e archive:import.
