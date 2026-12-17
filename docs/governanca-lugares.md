# Quem decide o que aparece no mapa?

Proposta para validação de D6, com dependências de D5 e D9 do [PRD v0.1](produto-v0.1.md). Os cenários servem para revisar a proposta antes da implementação.

## Decisões pendentes de Matthew

| ID | Recomendação para o piloto | Consequência |
|---|---|---|
| D6a | Autor autenticado pode criar diretamente quando não houver indício de duplicidade ou risco. Encaminhar dúvidas à moderação. | Menos espera para o primeiro relato. Exige definir o que sinaliza risco antes de liberar a criação direta. |
| D6b | Enquanto houver dúvida, manter o relato em rascunho privado. Quando o lugar for aprovado ou identificado como duplicata, mostrar o ponto final e pedir ao autor que confirme o envio. Se recusado, permitir escolher outro lugar. | Evita publicação involuntária em outro endereço. Requer guardar fotos pendentes e trazer o autor de volta. |
| D6c | Usuários sugerem correções e moderadores aprovam mudanças na ficha compartilhada. | Protege os relatos de outros autores e cria trabalho de revisão. |

## Um caso para testar a política

Ana quer publicar uma foto do Café Central. A busca mostra uma unidade com o mesmo nome a uma quadra e uma livraria no ponto escolhido. O café funciona dentro da livraria. Ana precisa conseguir explicar essa diferença. Obrigar a escolher o resultado mais próximo colocaria o relato no lugar errado. Criar livremente outra ficha a cada foto fragmentaria a história do café.

A pergunta para decidir é se alguém que abriu os dois relatos entenderia que descrevem o mesmo lugar físico. Nome, distância, categoria, endereço e contexto ajudam nessa decisão. Nenhum sinal isolado basta.

| Situação | Resultado proposto |
|---|---|
| Praça da Sé e o mesmo nome sem acento no mesmo ponto | Oferecer a praça existente. Preservar a grafia original na exibição. |
| Dois nomes em idiomas diferentes para o mesmo museu | Reunir experiências no museu e considerar o outro nome na busca. |
| Duas filiais na mesma rua | Manter lugares distintos. Mostrar contexto suficiente para escolher a unidade. |
| Mirante dentro de um parque | Permitir dois lugares quando a experiência puder ser atribuída especificamente ao mirante. |
| Estabelecimento que mudou de bairro | Encaminhar para revisão. Mover a ficha pode deslocar anos de relatos para o endereço errado. |
| Ponto cuja divulgação expõe uma residência ou área de reprodução de fauna | Priorizar proteção. Evitar revelar até a existência de um registro protegido na lista de candidatos. |

## Fluxo de contribuição proposto

1. O autor escolhe um lugar existente ou informa nome e ponto. A prévia identifica o lugar que ficará público. A posição do aparelho não é publicada.
2. Antes de criar, mostrar candidatos públicos com contexto geográfico. O autor pode reutilizar um deles ou explicar por que o seu é diferente.
3. Na confirmação, verificar novamente se outro autor já criou o mesmo lugar. Se surgir um candidato, preservar a contribuição e pedir confirmação antes de associá-la a outro ponto.
4. Separar a decisão sobre a ficha da decisão sobre o conteúdo. Aprovar um lugar não valida autoria, direitos ou autenticidade das fotos.
5. Mostrar ao colaborador o resultado da revisão e a ação disponível no próprio fluxo de contribuição. Isso dispensa uma central de notificações no piloto.

## Correções, fusões e proteção

**Correção.** Comparar a versão publicada e a proposta, com justificativa. Uma alteração de nome não muda o autor, o texto nem as datas dos relatos. Se outra revisão alterar a ficha durante a análise, comparar novamente antes de aplicar. Rejeitar uma correção mantém a versão publicada.

**Duplicidade confirmada.** O moderador identifica o lugar de destino e revisa as diferenças antes da fusão. Preservar as publicações, seus endereços públicos e os vínculos de autoria. Um usuário que guardou as duas fichas passa a ver uma entrada. Salvos de posts continuam independentes. O endereço anterior leva ao destino somente se ele for público. Manter denúncias em aberto e a visibilidade de cada post. Registrar origem, destino, responsável, motivo e data para investigar enganos.

**Risco de exposição.** Proposta para D5: permitir que a moderação suspenda a exibição do local e do conteúdo associado durante a análise. Incluir resultados, agrupamentos, fotos, textos, páginas antigas e prévias em salvos. Remover só o GPS da foto é insuficiente se o relato ensina a chegar ao ponto. Reavaliar cada conteúdo antes de restaurar a exibição. Uma fusão nunca deve contornar a proteção.

**Fila mínima.** Mostrar tipo do caso, justificativa, candidatos pertinentes, alterações propostas e impacto sobre publicações. Priorizar exposição de locais sensíveis. Registrar a decisão e oferecer ao autor uma explicação que não revele dados de terceiros. Medir casos pendentes, tempo até decisão e quantas propostas se tornam reutilizações para estimar a carga de um único mantenedor.

## Cenários de aceite adicionais

| ID | Exercício | Resultado esperado se a proposta for aprovada |
|---|---|---|
| G01 · A08 | Duas pessoas confirmam o mesmo mirante ao mesmo tempo. | Uma ficha pública. As duas conseguem concluir seus próprios relatos sem perder fotos. |
| G02 · A09 | O café e a livraria compartilham coordenadas. | Após confirmar a distinção, ambos são acessíveis mesmo no zoom máximo. Cada relato pertence ao lugar escolhido. |
| G03 · A09 | Duas correções partem da mesma versão e a primeira já foi aceita. | A segunda não sobrescreve a primeira sem nova análise. |
| G04 · A03/A13 | Fundir fichas com dois posts públicos cada e um quinto oculto. A mesma pessoa salvou ambas e um post. | Quatro posts no agrupamento, um lugar salvo e o post salvo. O quinto continua oculto. Repetir a decisão não duplica vínculos. |
| G05 · A14/A15 | Proteger o destino de uma fusão e consultar o endereço antigo. | Nenhuma coordenada, imagem, texto ou redirecionamento público revela o destino. Uma nova sugestão não confirma a existência do ponto protegido. |
| G06 · A14 | Remover o único post de um lugar. | O total de posts cai para zero. A existência da ficha é independente. Se pública, volta a acervo ou fica disponível apenas na busca e ao publicar, conforme D9a. |
| G07 · A10/A15 | A revisão indica outro ponto para o relato pendente. | Sob D6b, o relato continua privado até confirmação do autor. Se ele desistir, nenhuma foto aparece publicamente. |

## Limites ainda abertos

- Como reconhecer um caso claro sem permitir que uma simples variação de nome dispense revisão?
- Quem pode rever uma fusão incorreta e como redistribuir contribuições feitas depois dela?
- Quando um ponto sensível pode reaparecer com localização aproximada e quem autoriza isso?
- Qual o prazo de retenção das fotos de uma contribuição que não chegou a ser publicada?
