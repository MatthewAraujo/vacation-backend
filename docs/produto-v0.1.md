# Exploração geográfica comunitária — PRD v0.1

15 de dezembro de 2026 · Proposta para validação de produto · Responsável pela decisão: Matthew

Vacation é o nome de trabalho. Mapicus é referência conceitual. Este documento delimita comportamentos observáveis. As recomendações e os critérios associados a decisões abertas são provisórios. O agente deve registrar a resposta antes de implementar o comportamento afetado.

## 1. O que vale testar

**Missão** — Permitir que qualquer pessoa explore o mundo pela perspectiva de quem realmente esteve em cada lugar.

Quem tem curiosidade sobre Roma deve conseguir chegar a uma rua de Trastevere, comparar experiências de épocas diferentes e voltar ao mapa sem perder o bairro explorado. Quem mora ali pode contribuir com uma foto do cotidiano. Nenhum deles precisa planejar uma viagem, ter seguidores ou informar onde está agora.

**Hipótese** — Reunir perspectivas independentes no mesmo lugar ajuda o visitante a descobrir algo que queira investigar ou guardar. O diferencial está na combinação de contexto espacial, memória coletiva e procedência visível. Uma rua sem fama disputa espaço na mesma região que uma atração turística. Seguidores e patrocínio não compram visibilidade.

**Teste de valor** — Em uma região piloto com conteúdo, observar se alguém sem conta chega a um lugar desconhecido, identifica o que há ali e compara dois relatos sem ajuda. Em seguida, verificar se um morador consegue contribuir para esse mesmo lugar sem criar uma cópia. Registrar onde cada pessoa desiste e por quê.

## 2. Jornada e limites

1. **Explorar mapa** abre no mundo. Zoom ou busca levam a país, cidade, bairro e lugar. São escalas de leitura contínuas. Mapa e galeria de lugares compartilham a região e os filtros. No desktop aparecem lado a lado. No navegador do celular, é possível alternar entre ambos sem perder o enquadramento.
2. **Lugar** reúne nome, contexto geográfico, categorias e experiências de autores diferentes. A pessoa escolhe um relato.
3. **Publicação** apresenta fotos, autor, data da experiência quando conhecida, data de publicação, texto disponível e acesso ao lugar. Voltar recupera área, zoom e filtro.
4. **Autenticação e cadastro** aparecem quando uma ação exige identidade. O MVP oferece cadastro e login com e-mail e senha ou com Google (D1b confirmada). Ao retornar, a pessoa reencontra o alvo da ação.
5. **Criar publicação** começa pela escolha ou sugestão do lugar. Antes de publicar, o autor confere qual ponto ficará público, as fotos e o relato.
6. **Perfil** separa informações públicas dos controles pessoais de edição e exclusão.
7. **Salvos** permite reencontrar lugares e publicações de forma independente.

A denúncia parte do conteúdo. A fila de revisão é uma necessidade operacional fora das sete telas de uso geral. Sugestões de lugares fazem parte da contribuição.

| Horizonte | Compromisso proposto |
|---|---|
| Fase 1 · MVP web responsivo | Jornada acima, busca, agrupamentos, filtro por categoria, prevenção de duplicatas, edição e exclusão próprias, privacidade e moderação básica. Ver D1–D10. |
| Aplicativo para celular | Desenvolvimento após o lançamento do MVP web. Manter a alternância entre mapa e galeria (D2). |
| Fase 2 | Curtidas, comentários, seguidores, coleções privadas e compartilhamento controlado, notificações e descoberta aleatória de regiões com conteúdo. |
| Fase 3 | Avaliar vídeos, diários, itinerários, recomendações, tradução automática e monetização. |
| Sem compromisso | Reservas, avaliações comerciais, mensagens privadas, feed algorítmico, tags livres e promoção paga no mapa. |

## 3. Domínio e regras

Os intervalos abaixo preservam a numeração do briefing. Uma regra de fase futura descreve a intenção do produto e não amplia a primeira entrega.

| Conceito | Relação e responsabilidade |
|---|---|
| User e Profile | Uma identidade tem um perfil. Username único identifica o usuário. Dados de acesso ficam separados dos campos públicos. |
| Place | Ponto físico nomeado com coordenadas válidas. Pode existir sem relato e receber vários. Quem sugeriu o lugar não é dono dos relatos. |
| Post | Uma experiência de um autor em exatamente um Place válido. Um autor pode publicar várias experiências. O ponto apresentado vem do lugar escolhido. |
| Media | Cada foto publicada pertence a um Post na jornada comunitária. Cada Post publicado reúne de 1 a 10 fotos. |
| Category | Vocabulário administrado. Vários lugares por categoria e várias categorias por lugar. Classificação de experiências depende de D7. |
| SavedPlace e SavedPost | Cada vínculo une uma pessoa a um alvo. Guardar o relato não implica guardar o lugar. Repetir a ação não cria outra entrada. |
| Report | Uma denúncia liga denunciante, conteúdo denunciado e motivo. Um conteúdo pode receber várias denúncias. O moderador decide sobre o conteúdo. |
| Acervo | Registro externo associado a um lugar, com fonte, crédito e licença preservados. Sem autor comunitário fictício. |
| Collection, Comment, Reaction e Follow | Na fase 2, uma coleção de um usuário agrupa lugares, um comentário ou curtida liga autor a post e um seguimento liga duas pessoas em uma direção. |

### Identidade e confiança

- **RN-USR-01–05, 07**. Leitura pública sem cadastro. Criar, salvar, sugerir e denunciar exigem autenticação. Cada pessoa edita seu perfil e pode excluir suas publicações e conta. A posição atual nunca é compartilhada automaticamente.
- **RN-USR-06**. Seguir fica na fase 2. A prioridade do bloqueio exige decisão própria de segurança (D5).
- **RN-MOD-01–08**. Exigir autorização para publicar fotos. Proibir spam, publicidade disfarçada e avaliações fraudulentas. Remover EXIF desnecessário, inclusive GPS, das versões públicas. Possibilitar solicitação de exclusão de dados. Proteger locais privados ou frágeis inclusive quando o risco vem do próprio ponto escolhido.
- Uma denúncia entra em revisão. Moderadores podem ocultar ou remover conteúdo. A decisão deve valer também para busca, mapa, contagens, links diretos, imagens e salvos. Não prometer detecção automática de autoria ou de imagens sintéticas.

### Descoberta

- **RN-MAP-01–09**. O mapa guia a navegação. Carregar progressivamente apenas resultados da área explorada, agrupando por proximidade conforme o zoom. O número representa publicações públicas elegíveis. Ao chegar ao ponto, abrir o lugar e suas experiências. Buscar país, cidade, bairro ou lugar. Permitir filtros e excluir preferência patrocinada.
- **RN-DSC-01–04, 07**. Região e filtro definem elegibilidade. Incluir autores novos e lugares com um único relato. Permitir alcançá-los por zoom e busca sem exigir audiência. A descoberta aleatória é posterior.
- **RN-DSC-05–06**. Categoria entra no MVP. Ordenação por relevância, popularidade ou data e filtro por data da experiência dependem de D7. A data de envio não substitui a da visita.

### Contribuição

- **RN-PLC-01–09**. Aceitar também praias, ruas e mirantes informais. Ao sugerir um ponto, apresentar candidatos semelhantes próximos para reutilização. Evitar duplicatas sem fundir automaticamente homônimos. Usuários comuns podem propor correções, sem alterar diretamente o lugar compartilhado. Ver [governança de lugares e cenários de aceite](governanca-lugares.md) para D6.
- **RN-PST-01–10**. Validar lugar e quantidade de fotografias também na edição. Título e relato opcionais. Registrar separadamente experiência e publicação. Só o autor edita. Permitir denúncia. Aceitar registros reais do cotidiano. Proibir imagens geradas apresentadas como experiências reais.
- **Categorias iniciais propostas** — Gastronomia, História, Natureza, Pontos turísticos, Arte e cultura, Praias, Parques, Arquitetura, Cafés, Hospedagem, Trilhas e Lugares escondidos. Esta última exige atenção à proteção de locais sensíveis.

### Retorno e comunidade

- **RN-COL-01–02**. Salvar e desfazer separadamente para lugar e publicação (D3).
- **RN-COL-03–06**. Na fase 2, coleções personalizadas começam privadas e um lugar pode participar de várias. Mapa de salvos fica em avaliação separada.
- **RN-SOC-01–06**. URL pública de publicação no MVP. Na fase 2, uma curtida por pessoa e publicação, comentários com exclusão pelo próprio autor. Sem mensagens privadas no MVP.

## 4. Critérios de aceite

Cada linha é um cenário verificável. Validar o MVP em navegadores de desktop e celular, sem exigir a instalação de um aplicativo. Executar os casos de leitura também sem sessão, se D1 for aprovada.

| ID | Cenário e resultado esperado |
|---|---|
| A01 | Abrir o produto sem fornecer localização permite navegar do mundo até uma rua. Recusar localização não interrompe a jornada. |
| A02 | Mover rapidamente de Roma a Tóquio mantém resultados de Tóquio mesmo se Roma terminar depois. Área vazia oferece nova busca ou remoção do filtro. Falha de carregamento permite tentar novamente. |
| A03 | Dois lugares próximos têm respectivamente dois posts com dez e uma fotos e um post com três fotos. Agrupados exibem 3. Ao separar, exibem 2 e 1. Abrir o primeiro mostra dois relatos. Ocultar um deles reduz o total regional para 2. |
| A04 | Buscar país, cidade, bairro e lugar reposiciona o mapa no resultado escolhido. Homônimos exibem contexto regional. Busca sem correspondência permite reformular. |
| A05 | Filtrar por Praias mantém um lugar classificado como Praias e Natureza uma única vez, exclui um café sem essa categoria e recalcula os totais. Limpar recupera a área sem filtro. |
| A06 | Ambos os métodos de cadastro e login funcionam de forma independente (I09–I11). Cadastro com username já ocupado não cria identidade duplicada. Entrar permite retomar a ação. Após sair, tentar publicar, salvar ou denunciar exige nova autenticação e não altera dados. |
| A07 | O titular altera o próprio perfil. Outra pessoa não consegue alterá-lo nem ver dados de acesso. O titular consegue iniciar a exclusão da conta e solicitar exclusão de dados. Validar o desfecho conforme D5. |
| A08 | Sugerir uma rua nomeada é possível. Nome em branco ou coordenada inválida impede criação. Uma segunda sugestão do mesmo lugar permite reutilizá-lo. Duas sugestões simultâneas do mesmo ponto não produzem dois lugares públicos idênticos. |
| A09 | Um usuário comum sugere correção sem mudar a página pública. Dois cafés distintos de mesmo nome permanecem distinguíveis. Confirmar revisão conforme D6. |
| A10 | Autor autenticado publica com 1 ou 10 fotos e lugar válido, inclusive sem texto. Com 0, 11 ou lugar inválido, nada é publicado. Falha de envio não expõe relato incompleto. |
| A11 | Relato de setembro enviado em dezembro preserva ambas as referências. Editar texto mantém a data de publicação. Terceiros não editam nem excluem. O autor não consegue remover a última foto mantendo o post publicado. |
| A12 | Link de lugar reúne posts de dois autores, inclusive de um recém-chegado. Link de publicação abre diretamente fotos e relato, permite chegar ao lugar e não exige seguir ninguém. Voltar ao mapa preserva o contexto. |
| A13 | Salvar duas vezes mantém uma entrada. Desfazer o salvamento do lugar preserva o post salvo. Outra conta não acessa a lista privada proposta em D3. |
| A14 | Denúncia autenticada com motivo aparece para revisão. Conta comum não modera. Ocultar ou remover impede acesso público inclusive pela URL anterior da foto. Excluir o próprio relato preserva o lugar e os demais relatos. |
| A15 | Foto com GPS e identificação do aparelho não expõe esses campos nem em miniatura. A prévia mostra o lugar que ficará visível. Local protegido não pode ser reconstruído por busca, marcador, página ou imagem disponibilizada. |
| A16 | O autor conhece a exigência de direitos e autenticidade antes do envio. É possível denunciar imagem sintética como falsa experiência e retirá-la após revisão. |
| A17 | Se houver importação, cada item mostra origem, crédito e licença aplicável. Item sem procedência verificável não entra. Acervo não simula pessoa, visita ou contribuição comunitária. |
| A18 | Em tela estreita e por teclado, buscar, percorrer a galeria como lista acessível dos lugares da área do mapa, abrir fotos, voltar e salvar são possíveis sem gestos exclusivos. Foco visível, controles nomeados e alternativas textuais permitem uso com leitor de tela. |
| A19 | Nomes como São Paulo e 東京 são preservados. Uma área que cruza o antimeridiano mostra cada resultado uma vez. Mudar o fuso de leitura não desloca o dia informado da experiência. |

## 5. Decisões de produto
Consultar [identidade, acesso e privacidade](identidade-privacidade.md) para D1, D3 e D5, [publicações e autenticidade](publicacoes.md) para D4, [governança dos lugares](governanca-lugares.md) para D6 e [exploração do mapa](exploracao.md) para D7 e D9.

| ID | Recomendação e motivo | Ponto a resolver |
|---|---|---|
| D1 | Abrir mapa, lugares e posts sem conta para testar valor na primeira visita. | Confirmar acesso anônimo, campos públicos do perfil e se páginas podem ser indexadas externamente. |
| D2 | Ordem aprovada. Primeiro lançar a web responsiva, depois desenvolver o aplicativo para celular. | Definir idiomas da interface e, posteriormente, plataformas e tecnologia do aplicativo. |
| D3 | Incluir ambos os tipos de salvos em lista privada. O briefing explicita posts e o roadmap só menciona lugares. | Confirmar escopo, privacidade e adiamento do mapa de salvos. |
| D4 | Aprovados lugar obrigatório, 1–10 fotos reordenáveis, primeira como capa, título, relato e data opcionais, data parcial, remoção de EXIF público e edição fiel à cena. | Definir formatos, limites de tamanho, datas futuras, retenção de originais e mudança de lugar. |
| D5 | Começar com revisão humana, ocultação preventiva de locais sensíveis e canal de exclusão. | Quem revisa, quais alvos, bloqueio, recurso, prazos, retenção de originais e destino dos relatos após exclusão da conta? |
| D6 | Reutilizar candidatos e revisar casos ambíguos para proteger o lugar coletivo. | Quem aprova novos lugares e correções? O que acontece com o relato enquanto aguarda? Como distinguir vizinhos, mesclar duplicatas e preservar links e salvos? |
| D7 | Aprovados mapa e galeria integrados (D7e) e capa da publicação pública mais recente por lugar (D7f). Proposta restante — filtrar por categoria do lugar e listar relatos por publicação mais recente, sem pontuação social. | Confirmar ordem inicial, categorias do post e adiamento dos demais filtros e ordenações. |
| D8 | Adiar interações sociais para concentrar revisão em fotos e relatos. | Confirmar fase 2 para curtidas, comentários, seguidores e coleções. |
| D9 | Aprovados mapa global, piloto comunitário no Rio de Janeiro, OpenStreetMap para geografia e Wikimedia Commons para fotos de acervo identificadas. | D9a aprovada. Comunidade em verde, acervo em azul e fichas sem fotos apenas na busca e ao publicar. Definir critérios de licença. |
| D10 | Medir valor por lugar descoberto e impor orçamento operacional antes do piloto. | Validar definição de profundidade, medição anônima, janela de sessão, metas de desempenho e teto mensal. |

## 6. Piloto e evidências

O [piloto no Rio de Janeiro](piloto-rio.md) concentra a aquisição inicial no Brasil sem restringir a exploração ou a publicação em outras regiões. Separar fotos de acervo de relatos e métricas comunitárias. Verificar licença e atribuição antes de incorporar material externo.

**Métrica principal candidata** — Descobertas significativas semanais. Para o piloto, testar contar uma vez por par explorador–lugar na semana quando houver salvamento do lugar ou abertura de dois relatos distintos dele. Duas ações no mesmo par contam uma vez. A segunda condição favorece lugares densos. Comparar resultados de lugares com um e vários relatos. Sem identificação semanal apropriada, divulgar sessões anônimas separadamente, sem tentar reconhecer visitantes por características do dispositivo.

| Indicador auxiliar | Leitura proposta |
|---|---|
| Exploradores ativos semanais | Pessoas mensuráveis que navegaram no mapa ou fizeram busca na semana. |
| Contribuidores ativos | Autores distintos que publicaram na semana, excluindo acervo. |
| Cobertura e densidade | Fração das áreas piloto com relatos públicos e quantidade de relatos por área. |
| Lugares por sessão | Lugares distintos abertos por sessão de exploração. |
| Taxa de salvamento | Pares pessoa–lugar com salvamento entre os pares que abriram o lugar no período. Separar o efeito do cadastro. |
| Retenção D7 e D30 | Fração da coorte inicial mensurável que volta a explorar no respectivo dia. |
| Conversão em contribuição | Fração de exploradores da coorte que publica pela primeira vez na janela acordada. |

## 7. Sequência de validação e entrega
O framework do backend já foi escolhido. A [ADR 001](adr/001-nestjs.md) registra a adoção de NestJS e a descontinuação do desenvolvimento em Go.

| Etapa | Saída verificável |
|---|---|
| 0. Produto | Registrar decisões D1–D10 com data e responsável. Ensaiar a jornada de Roma e o caso de local sensível. |
| 1. Preparação técnica posterior | Confrontar legado com regras aprovadas. Propor arquitetura, alternativas e custos, modelo geoespacial, contratos, esquema e estratégia de imagens. Avaliar manutenção individual, sem microsserviços. |
| 2. Exploração com amostra autorizada | Validar A01–05, A12, A17–19 em área vazia, densa e global. Medir tempo até resultados úteis e volume transferido ao navegar. |
| 3. Contribuição em piloto fechado | Validar A06–11 e A14–16 antes de abrir envio público. Repetir testes de leitura com remoções e autores novos. |
| 4. Retorno e lançamento regional | Validar A13 e repetir a jornada completa. Conferir fila de moderação, custos de fotos e mapas por sessão e indicadores de descoberta frente a D10. |

### Ponto de partida do repositório

Inspeção estática de d0e8581. O README histórico descreve fotos de férias. Em cmd/migrate/migrations, locations referencia uma foto por photoID e posts não identifica um lugar compartilhado. A migração de usuários declara unicidade de email, sem a mesma garantia para username. A descrição é obrigatória no esquema antigo. O campo favorite não identifica quem salvou o quê.

Em service há rotas de cadastro, login, posts e uma seleção de dez lugares famosos. Isso não comprova autorização por autor, exploração por área ou deduplicação. Antes de reaproveitar dados, verificar se existem registros reais e como tratar fotos de um post com coordenadas divergentes. Não inferir automaticamente o lugar nem a experiência a partir de metadados. A inspeção não executou a aplicação nem acessou bases de dados.
