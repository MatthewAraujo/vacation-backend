# Explorar o mundo pelo mapa

Decisões e propostas para D7 e D9 do [PRD v0.1](produto-v0.1.md). O [piloto no Rio](piloto-rio.md) define as fontes iniciais. A visibilidade dos lugares foi aprovada em D9a. As regras de área visível, contagem de publicações e acesso sem depender de seguidores vêm do briefing. A integração entre mapa e galeria foi aprovada para o MVP. A ordenação e os demais pontos da tabela de propostas seguem em avaliação.

## D7e · Mapa e galeria integrados — aprovado

Na tela Explorar, a galeria apresenta a lista de lugares da área visível com uma foto representativa por lugar. No desktop, mapa e galeria aparecem lado a lado. No navegador do celular, a pessoa alterna entre ambos sem perder a região, o zoom ou o filtro. As duas visualizações compartilham os mesmos resultados, mesmo quando a galeria ainda está carregando mais itens.

Cada cartão identifica o lugar pelo nome e informa quantas publicações públicas ele reúne. Abrir o cartão leva à página do lugar. A galeria de um post continua mostrando as fotos daquela experiência.

**D7f · Foto representativa aprovada.** Usar a primeira foto da publicação pública mais recente do lugar. Vale a data de publicação, independentemente da data da experiência ou de edições posteriores. Se o autor reordenar as fotos desse relato, atualizar a capa. Se ele for ocultado ou excluído, usar a capa do próximo relato público mais recente. Sem relatos públicos, retirar a miniatura e aplicar D9a quanto à visibilidade da ficha.

## D9a · Visibilidade aprovada

Usar o primeiro estado aplicável a cada lugar público. Excluir lugares protegidos antes de avaliar as fotos. Identificar os estados também por texto ou ícone acessível.

| Estado | Condição | Exibição |
|---|---|---|
| Comunidade · verde | Pelo menos uma publicação pública | Mapa e galeria com a capa definida em D7f. |
| Acervo · azul | Sem publicação pública, com foto de acervo autorizada | Mapa e galeria com crédito e identificação de acervo. |
| Sem fotografias | Nenhuma foto pública disponível | Apenas busca e seleção de lugar ao publicar. |

Recalcular o estado quando o conteúdo mudar. O primeiro relato público converte o marcador azul em verde sem duplicar a ficha. Ao retirar o último relato, voltar ao acervo se houver foto autorizada.

Proposta para grupos mistos — mostrar separadamente “3 publicações” e “2 lugares de acervo”. Contar cada lugar azul uma vez, mesmo com várias fotos. Em uma área só com acervo, mostrar apenas a quantidade de lugares de acervo. A escolha da capa entre várias fotos de acervo continua aberta.

## De onde vem a relevância

Em uma praça há um museu com 120 relatos e um café com um. De longe, o agrupamento indica **121 publicações**. Ao abrir a lista da área, a pessoa encontra **dois lugares**, cada um com sua contagem. O relato do café não precisa disputar posição com 120 fotos de capa do museu. Dentro do museu, o visitante compara as experiências dos autores.

Essa separação orienta a proposta. A área define o que entra, a proximidade do centro organiza os lugares e a data de publicação organiza os relatos de cada lugar. O centro é o da tela, sem consultar a posição do visitante.

## Jornada proposta

| Momento | O que aparece | Ação disponível |
|---|---|---|
| Mundo | Distribuição de publicações e lugares de acervo em grupos. | Aproximar, buscar ou abrir a lista da área. |
| País ou região | Os grupos mudam conforme o zoom. | Selecionar um grupo para enquadrar os lugares que ele contém. |
| Cidade ou bairro | Grupos e pontos individuais com contagem. | Filtrar por categoria ou percorrer a lista dos lugares visíveis. |
| Lugar | Nome, contexto geográfico, categorias e relatos. | Abrir um relato, salvar ou voltar ao mapa. |
| Publicação | Galeria, autoria, experiência e data de publicação. | Voltar ao lugar e retomar a exploração com área, filtro e posição na lista preservados. |

As escalas são contínuas. Um grupo com vários lugares aproxima o mapa. Se a aproximação não puder separá-los, abrir uma lista dos integrantes. Um ponto com um único lugar abre sua página mesmo quando há centenas de relatos.

## Regras propostas para o piloto

| Decisão | Recomendação | Efeito observado |
|---|---|---|
| D7a | Mostrar uma entrada por lugar, ordenada por distância ao centro da área. Desempatar por nome e manter ordem estável entre homônimos. | Afastar ou mover o mapa pode mudar a ordem. Indicar “Mais próximos do centro do mapa”. |
| D7b | No lugar, ordenar por publicação mais recente. Editar não promove o relato. | Um relato antigo enviado hoje aparece entre os recentes. Exibir a data da experiência separadamente. |
| D7c | Um filtro de categoria por vez, aplicado ao lugar. Oferecer “Todas”. | Um lugar com duas categorias aparece em ambas as consultas. Todos os seus relatos públicos são elegíveis quando o lugar corresponde. |
| D7d | Atualizar a área ao terminar o movimento. Carregar mais lugares ou relatos à medida que forem solicitados. | A primeira página da lista não limita os totais do mapa. Evitar baixar galerias completas durante a navegação. |

Adiar ordenação por popularidade, filtro por data, categorias próprias da publicação e descoberta aleatória. O piloto permite observar se a ordenação pelo centro desfavorece lugares nas bordas. Se isso acontecer, testar alternativas com a mesma região e o mesmo conjunto de relatos.

## Busca e estados da tela

- **Busca geográfica.** Distinguir cidade, bairro, país e lugar. Diante de homônimos, mostrar contexto regional antes de mover o mapa. Buscar em outras regiões sem restringir sugestões à tela atual.
- **Filtro ativo.** Uma busca por região preserva o filtro. A escolha explícita de um lugar fora da categoria abre sua página com aviso. Ao voltar, manter o filtro. Não contar esse lugar nos resultados filtrados.
- **Sem resultados.** Distinguir ausência de lugares com fotos públicas de ausência de correspondência com o filtro. Oferecer ampliar a área ou limpar o filtro. Não saltar para outra cidade sem ação do visitante.
- **Erro ou resposta atrasada.** Permitir nova tentativa sem perder o enquadramento. Descartar resultados de uma área ou filtro anterior. Nunca apresentar falha como total zero.
- **Celular e acessibilidade.** Alternar entre mapa e galeria sem perder o contexto. Expor por texto a quantidade e sua unidade. Permitir zoom, seleção e retorno por teclado, com foco recuperado no elemento anterior quando ainda existir.
- **Privacidade.** Excluir itens protegidos antes de contar, listar ou sugerir. Uma ficha protegida não pode ser confundida com um lugar público vazio que aceita contribuições.

## Cenários de aceite do MVP web

Reaplicar os cenários de celular ao aplicativo quando ele for desenvolvido após o lançamento da web (D2).

| ID | Exercício e resultado esperado |
|---|---|
| M01 · A03 | Museu com 120 relatos e café com um. O grupo indica 121 publicações. A lista tem dois lugares. Se o café estiver mais perto do centro, aparece primeiro. |
| M02 · A03 | Café e livraria na mesma coordenada. Ao atingir o limite de aproximação, ambos podem ser escolhidos pela lista, inclusive por teclado. |
| M03 · A05 | O café tem duas categorias e um post com dez fotos. Filtrar por Cafés exclui o museu e mantém uma publicação. Limpar restaura 121. |
| M04 · A02 | Trocar de região e depois de categoria. Somente a combinação atual pode atualizar mapa, lista e totais, independentemente da ordem das respostas. |
| M05 · A04 | Buscar uma cidade homônima em outro país, selecionar pelo contexto regional e abrir uma ficha pública sem fotos. A busca mostra a ficha sem acrescentar um marcador comunitário. |
| M06 · A12 | Um relato sobre setembro publicado em dezembro aparece antes de um enviado em novembro. Editar o de novembro não muda a ordem. |
| M07 · A18 | No navegador do celular, abrir a segunda parte da lista, consultar uma foto e voltar. Recuperar enquadramento, filtro e posição. A contagem total independe da parte carregada. |
| M08 · A14 | Proteger o café do cenário M01. O museu permanece com 120 relatos. Busca, lista, grupos e sugestões não revelam o café. |
| M09 · A19 | Ao atravessar o antimeridiano, pontos visíveis dos dois lados aparecem uma vez cada. Relatos fora da área ficam de fora. |
| M10 · A05/A18 | No desktop, filtrar por Cafés com mapa e galeria lado a lado. O café aparece uma vez na galeria e o museu desaparece das duas visualizações. |
| M11 · A12/A18 | No navegador do celular, alternar entre mapa e galeria, abrir um cartão e voltar. A região, o zoom, o filtro e a posição na galeria são preservados. |
| M12 · A14 | Ocultar o relato que fornecia a miniatura. A foto deixa de aparecer no cartão. A capa do próximo relato público mais recente assume o cartão. |
| M13 · A11 | Publicar em dezembro uma experiência de setembro. A capa substitui a de um relato publicado em novembro, mesmo que a visita de novembro seja posterior. Editar o relato de novembro não altera o cartão. |
| M14 · A11 | Reordenar as fotos da publicação pública mais recente. Após salvar, a nova primeira foto representa o lugar na galeria web em desktop e celular. |
