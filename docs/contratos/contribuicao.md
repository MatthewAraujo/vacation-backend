# Contribuição web

Prefixo do navegador `/api/community`. A API recebe `/community`. Fotos visíveis têm leitura pública. Demais operações usam sessão e perfil. Escritas exigem origem da web. Corpos JSON, exceto o formulário de publicação.

| Operação | Contrato |
|---|---|
| GET archive/:id ou photos/:id | Retorna a imagem quando o conteúdo está público. Foto de publicação em lugar pendente ou recusado abre só para o autor, pela sessão. |
| GET post/:id | O autor lê a própria publicação, inclusive em lugar pendente ou recusado. place.status indica approved, pending ou refused. |
| GET mine | Salvos privados, propostas e dados da conta para a área de contribuição. Cada publicação traz placeStatus e removed, com a regra descumprida quando um moderador a removeu (só o autor vê). rules lista as regras da comunidade. Moderadores recebem também actions, as 50 decisões mais recentes; e similar nas denúncias de lugar. Cada salvo traz placeId, placeName, latitude e longitude do lugar, para o mapa dos salvos. A fila é restrita à moderação. |
| POST save | kind igual a place ou post, target e save booleano. |
| POST post | Multipart com place, confirm igual a true, order em JSON e photos para novas fotos. id indica edição. title até 160 caracteres, body até 4000 e date em AAAA, AAAA-MM ou AAAA-MM-DD são opcionais; período inteiramente no futuro (calendário de Brasília) é recusado. place aceita lugar no ar ou lugar pendente sugerido pelo próprio autor. Na edição, o lugar só muda se o atual foi recusado; senão 409. |
| DELETE post/:id | Exclusão pelo autor. |
| POST review | kind igual a place, post, proposal ou correction, reason e target salvo em proposal. Para proposta ou correção incluir name, context, category, lat e lon. Nome parecido a até 50 m responde 409 com duplicates; confirm igual a true envia mesmo assim. A proposta cria o lugar pendente e o retorna em place. |
| POST moderate | Moderador informa id da revisão e action. approve para proposta ou correção (sensitive igual a true aprova como área sensível). remove para publicação e hide para lugar exigem rule, uma das regras da comunidade. merge para proposta ou denúncia de lugar, com into, o lugar que fica: publicações, salvos, acervo e categorias vão para ele. dismiss arquiva; numa proposta, recusa o lugar pendente. Cada decisão fica registrada. |
| POST undo | Moderador informa o id de uma decisão. Desfaz e devolve a revisão à fila. Só a decisão mais recente de cada item pode ser desfeita; senão 409. |
| POST sensitive | Moderador informa place e sensitive booleano. Em área sensível, o ponto público vira o centro de uma célula de 0,09° (cerca de 10 km). |
| GET place/:id | Moderador lê sensitive, status, mergedInto e o ponto exato (exact) de uma área sensível. |

order contém de 1 a 10 objetos na ordem de apresentação. Cada item admite alt. Para manter uma foto informar sua url existente. Os demais itens consomem os arquivos enviados em sequência.

[Esquema](../../api/db/migrations/003_community.sql) · [Lugares pendentes](../../api/db/migrations/008_pending_places.sql) · [Moderação](../../api/db/migrations/010_moderation.sql) · [Decisões](../adr/004-contribuicao.md) · [Exemplos executáveis](../../api/test/integration/community.spec.ts)
