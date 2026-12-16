# Etapa 6 · Páginas públicas

16 de dezembro de 2026 · Critérios atendidos. O acompanhamento está no Linear, na milestone "6 · Páginas públicas" do projeto Vacation · MVP.

| Critério | Evidência |
|---|---|
| Lugar e publicação abrem por link sem login | [feed.spec.ts](../../../api/test/integration/feed.spec.ts) e o cenário "direct URL" de [explore.spec.ts](../../../web/tests/explore.spec.ts). Lugar pendente continua fechado. |
| O filtro muda mapa e lista juntos (MAT-80) | [feed.spec.ts](../../../api/test/integration/feed.spec.ts) compara, para cada combinação de filtros, os lugares do mapa com os da lista. No navegador, o cenário "ano, até 3 registros e ordem". |
| Salvos aparecem no mapa (MAT-81) | Mapa na aba Salvos de Minha área, conferido em [contribute.spec.ts](../../../web/tests/contribute.spec.ts). |
| "Mais salvos" ordena pela contagem de salvamentos (MAT-82) | [feed.spec.ts](../../../api/test/integration/feed.spec.ts), na lista e na página do lugar. |

## Decisões de Matthew em 16/12/2026

- **Lista ao lado do mapa:** mostra registros, não lugares. Cada publicação é um registro. Nos lugares sem publicação, cada foto de acervo é um registro, com crédito. O cabeçalho mostra "N registros em M lugares".
- **Filtros:** categoria, ano da experiência e "só lugares com até 3 registros". Os três valem para o mapa e para a lista.
  - Com ano, ficam só as publicações daquele ano. Lugares só de acervo saem, porque o acervo não tem data de experiência.
- **Ordenação:** Mais recentes (padrão, pela data de publicação) ou Mais salvos (RN-DSC-08: quantas pessoas salvaram a publicação). "Relevância", que aparece no canvas, fica para depois.
  - Salvar um lugar não conta para as publicações dele.
  - O acervo não tem data nem salvos, então vem depois das publicações nas duas ordens.
- **Salvos no mapa:** a aba Salvos de Minha área ganha um mapa com os lugares salvos e os lugares das publicações salvas. A lista abaixo dele traz os mesmos itens para teclado e leitor de tela.

## Verificação

- **Testes de mutação:** três quebras deliberadas, e os testes pegaram as três.
  - Ignorar o ano nas publicações da lista.
  - Ignorar os salvos em "Mais salvos".
  - Contar só publicações em "até 3 registros", o que deixava passar um lugar com 4 fotos de acervo.
- **Benchmark do mapa:** p95 de 50 ms no zoom 12 com a consulta nova. O limite é 300 ms.
- **Banco:** a [migração 009](../../../api/db/migrations/009_saves.sql) cria um índice para contar os salvos por publicação.
