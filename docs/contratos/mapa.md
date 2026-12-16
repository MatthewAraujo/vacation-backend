# API de exploração para a web

[OpenAPI 3.1 das rotas públicas](mapa.openapi.json) · [Exemplo dos marcadores](mapa.json) · [Roteiro HTTP executável](../../api/scripts/smoke.cjs)

A jornada abaixo descreve a amostra sintética da suíte de integração. A [demonstração web](../../README.md) usa um catálogo separado de 21 lugares com fotos de acervo. Nela, pesquise Rio de Janeiro, selecione a categoria Praias ou acesse /places/copacabana. A API da demo escuta em http://127.0.0.1:3261.

## Jornada sem sessão

1. `GET /search?q=Rio%20de%20Janeiro` busca cada palavra como trecho literal do nome ou contexto, ignorando caixa e acentos latinos comuns. Prioriza o nome exato, depois prefixos e trechos do nome. Retorna até 30 resultados com tipo, contexto e centro. A cobertura depende da carga de regiões. Não há geocodificador externo.
2. `GET /exploration/map?west=-43.21&south=-22.95&east=-43.15&north=-22.90&zoom=5` retorna dois marcadores na amostra: o museu, com duas publicações, e o café, só de acervo. Com até 60 lugares na região, não há grupos.
3. Numa região com mais de 60 lugares, `GET /exploration/gallery?…&cell=<cell>` lista os integrantes de um grupo. Usar o valor cell da resposta real, mantendo os parâmetros originais. Omitir cell para a galeria inteira. Acrescentar categoryId=cafes em ambas as rotas para filtrar.
4. `GET /exploration/feed?…` lista os registros da mesma área para a lista ao lado do mapa: publicações públicas e, dos lugares sem publicação, as fotos de acervo. Traz total e places para o cabeçalho "N registros em M lugares". sort=saved ordena pelo número de pessoas que salvaram cada publicação; o padrão é a data de publicação. Acervo vem depois das publicações nas duas ordens.
5. `GET /places/museum` retorna categorias, publicações resumidas e fotos de acervo em listas distintas, e `wikipedia`: o primeiro parágrafo do artigo em português, com título, link e licença, ou null. `GET /posts/new` traz fotos ordenadas, lugar e data da experiência com precisão de mês. Tratar a data da experiência como texto de calendário, sem conversão de fuso.

## Parâmetros e estados

- Limites em graus decimais. Longitude entre −180 e 180 e latitude entre −90 e 90. Sul menor que norte. Oeste maior que leste cruza o antimeridiano. Mundo inteiro de −180 a 180. Zoom finito e não negativo, inclusive fracionário.
- Mapa, galeria e lista de registros aceitam os mesmos filtros: categoryId, year (AAAA: só publicações com experiência naquele ano; lugares só de acervo saem) e few=true (só lugares com até 3 registros, contando publicações ou, sem elas, fotos de acervo). Com ano, o número do marcador conta só as publicações daquele ano.
- O endereço de um lugar unido a outro abre o lugar que ficou. Em área sensível, latitude e longitude são o centro de uma célula de cerca de 10 km; o ponto exato não sai em nenhuma rota pública. Lugar e publicação respondem com Cache-Control no-cache, para uma remoção valer na próxima abertura.
- A ficha do lugar aceita sort=saved para as publicações; cada uma traz saves.
- A galeria e a ficha aceitam limit de 1 a 100, padrão 20, e offset a partir de zero. Aplicar nextOffset até receber null. Na ficha, o deslocamento vale para as duas listas. Reiniciar ao trocar área, zoom ou filtro. Alterações concorrentes podem deslocar itens.
- Marcador community traz publicPostCount. Archive representa um lugar sem relato público. Cluster traz contagens distintas e cell. Não somar unidades para mostrar um total de relatos. A chave cell só vale para a mesma consulta. Até 60 lugares na região, depois de filtros e visibilidade, cada lugar volta como marcador próprio. Acima disso, os lugares são agrupados numa grade que parte do canto sudoeste, com células de 60 px em tiles de 256 px: lado de 60 × 360 / 256 graus dividido por 2 elevado ao zoom, limitado a 30. Lugares no mesmo ponto viram marcadores sobrepostos quando a região tem até 60 lugares; a galeria lista todos. Um centroide não identifica um lugar.
- Na galeria, a ordem provisória é distância esférica ao centro, nome e ID. A foto de acervo provisória é a primeira autorizada por ID. Atribuição acompanha o cartão. A capa da comunidade segue D7f.
- Parâmetros inválidos retornam 400. Item ausente ou protegido retorna 404. Falha de leitura retorna 500 e ausência de configuração do banco retorna 503. Uma consulta bem-sucedida sem pontos retorna 200 com markers vazio. No cliente, descartar respostas de consultas anteriores.
