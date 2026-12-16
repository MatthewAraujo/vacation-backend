# Etapa 5 · Publicações

16 de dezembro de 2026 · Critérios atendidos; acompanhamento no Linear (milestone "5 · Publicações" do projeto Vacation · MVP)

| Critério ou regra | Evidência |
|---|---|
| Zero ou 11 fotos são recusadas | [community.spec.ts](../../../api/test/integration/community.spec.ts) |
| Arquivo público não tem GPS | [photos.spec.ts](../../../api/test/domain/photos.spec.ts): JPEG, PNG e WebP com coordenadas reais saem sem EXIF, XMP e IPTC. |
| Só o autor edita | [community.spec.ts](../../../api/test/integration/community.spec.ts): outra pessoa recebe 403 ao editar e excluir. |
| Data no futuro é recusada (MAT-73) | [experience-date.spec.ts](../../../api/test/domain/experience-date.spec.ts), inclusive na virada do dia entre UTC e Brasília. |
| Publicar em lugar novo ainda não aprovado (MAT-72) | [pending.spec.ts](../../../api/test/integration/pending.spec.ts) e o cenário de navegador de contribuição. |

## Publicar em lugar pendente

Decisões de Matthew em 16/12/2026:
- O autor só troca o lugar de uma publicação quando a sugestão do lugar foi recusada.
- Data inteiramente no futuro é recusada.
- As fotos continuam numa versão de até 1920 px no banco (MAT-74).

A sugestão de lugar novo cria o lugar com status pendente ([migração 008](../../../api/db/migrations/008_pending_places.sql)). Quem sugeriu pode publicar nele.

- **Enquanto o lugar está pendente:** a publicação e as fotos só abrem para o autor. Ela não aparece na busca, no mapa, no perfil público nem na base aberta.
- **Se for aprovado:** a publicação aparece para todos.
- **Se for recusado:** a publicação continua só para o autor, que escolhe outro lugar.
- **Se a conta for excluída:** as sugestões pendentes dela são recusadas.

Unir lugares duplicados fica para a etapa 7 (MAT-86). Ao unir, as publicações devem ir junto.

Os testes de mutação pegaram as duas quebras: liberar a troca de lugar a qualquer momento e deixar qualquer pessoa publicar num lugar pendente.
