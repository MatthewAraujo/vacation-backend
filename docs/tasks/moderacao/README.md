# Etapa 7 · Moderação

16 de dezembro de 2026 · Critérios atendidos. O acompanhamento está no Linear, na milestone "7 · Moderação" do projeto Vacation · MVP.

| Critério | Evidência |
|---|---|
| Publicação removida e suas fotos param de abrir em até 1 minuto (MAT-83) | [moderation.spec.ts](../../../api/test/integration/moderation.spec.ts): logo depois da remoção, a publicação, as fotos (inclusive para o autor), o mapa, a lista e a página do lugar deixam de mostrá-la. A página responde com no-cache e as fotos com no-store, então o navegador não guarda cópia. |
| O autor recebe a regra (MAT-84) | Mesmo teste: o autor vê a regra na Minha área; quem denunciou não vê nada. No navegador, [moderate.spec.ts](../../../web/tests/moderate.spec.ts). |
| Toda decisão pode ser desfeita (MAT-85) | Um teste por tipo de decisão: remover, ocultar, aprovar e recusar sugestão, aprovar correção, arquivar, unir e área sensível. |

## Decisões de Matthew em 16/12/2026

- **Regras da comunidade:** o moderador escolhe uma ao remover uma publicação ou ocultar um lugar.
  1. Foto ou relato não é do lugar.
  2. Conteúdo ofensivo, violento ou discriminatório.
  3. Dados pessoais ou pessoas identificáveis sem consentimento.
  4. Propaganda ou spam.
  5. Conteúdo de outra pessoa sem permissão (direitos autorais).
  6. Expõe um local sensível.
- **Aviso ao autor:** fica na Minha área. Quando houver provedor de e-mail (MAT-92), o mesmo aviso vai também por e-mail.
- **Desfazer:** qualquer moderador desfaz qualquer decisão, a qualquer momento, e fica registrado quem desfez. Não vale para conteúdo que o autor excluiu ou que saiu com uma conta excluída.
- **Área sensível (MAT-87):** o moderador marca o lugar, na aprovação ou depois. O ponto exato só aparece para moderadores.

## Como funciona

- **Registro:** cada decisão vira uma linha em moderation_action ([migração 010](../../../api/db/migrations/010_moderation.sql)), com moderador, regra e o estado anterior.
- **Remover:** a publicação sai do ar, mas as fotos ficam guardadas no banco, fora das rotas públicas. Antes desta etapa, remover apagava as fotos, o que impedia desfazer.
- **Ordem ao desfazer:** só a decisão mais recente de cada item pode ser desfeita. Por exemplo, uma correção aprovada depois marcada como área sensível: desmarcar primeiro, depois desfazer a correção. Arquivar uma denúncia não bloqueia nada.
- **Desfazer devolve à fila:** a denúncia ou sugestão volta para uma nova decisão.
- **Unir lugares (MAT-86):** publicações, salvos, fotos de acervo e categorias vão para o lugar que fica. O endereço antigo passa a abrir o lugar que ficou. Unir uma sugestão pendente leva a publicação de quem sugeriu, que passa a aparecer para todos. Desfazer devolve cada item ao lugar de origem.
- **Área sensível:** o ponto público vira o centro de uma célula de 0,09° (cerca de 10 km), e o exato fica em exact_point, que nenhuma rota pública lê.
  - O aviso de duplicado continua comparando com o ponto exato.
  - Uma correção aprovada num lugar sensível atualiza o ponto exato.
  - A reimportação do OSM não devolve o ponto exato nem reabre um lugar unido.

## Verificação

- **Testes de mutação:** quatro mudanças deliberadas.
  - Voltar a apagar as fotos ao remover: os testes pegaram.
  - Permitir desfazer fora de ordem: os testes pegaram.
  - Manter o ponto exato como público na área sensível: os testes pegaram.
  - Mostrar o aviso de remoção mesmo depois de desfeito: passou, mas é equivalente. O aviso só é lido para publicações fora do ar, e desfazer devolve a publicação ao ar.
- **Benchmark do mapa:** continua abaixo de 300 ms.

## Pendências

- **Desfazer uma aprovação depois que outras pessoas publicaram no lugar:** o lugar volta a pendente, e essas publicações saem do ar até nova decisão.
- **Unir em cadeia:** se o lugar que ficou for depois unido a um terceiro, o endereço mais antigo deixa de abrir. Só um nível é seguido.
