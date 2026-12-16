# Identidade, acesso e privacidade no piloto

Proposta de produto vinculada a D1, D3 e D5 do [PRD v0.1](produto-v0.1.md). Os dois métodos de entrada estão confirmados. A escolha da biblioteca de autenticação fica para o desenho técnico.

## Primeira visita

Ana explora um bairro sem informar onde está. Ao tentar salvar uma praça, encontra a opção de entrar ou criar conta. Se cancelar, continua na mesma praça com o filtro anterior. Se entrar, volta à praça e confirma o salvamento. Se a praça tiver sido protegida nesse intervalo, a ação fica indisponível e a página deixa de mostrar o ponto.

## Quem pode fazer o quê

| Ação | Visitante | Pessoa autenticada | Moderador |
|---|---|---|---|
| Explorar mapa, lugares, posts e perfis públicos | Sim | Sim | Sim |
| Salvar, denunciar, sugerir lugar ou correção | Após entrar | Sim | Sim |
| Editar perfil ou relato, excluir relato ou conta | Após entrar | Apenas próprios | Apenas próprios |
| Consultar salvos e rascunhos pessoais | Após entrar | Apenas próprios | Apenas próprios |
| Decidir denúncias, ocultar conteúdo e revisar lugares | Não | Não | Sim, no escopo da revisão |

Na revisão de um lugar, mostrar a proposta e sua justificativa. O relato em rascunho permanece privado conforme [D6b](governanca-lugares.md). O moderador pode retirar um relato de circulação sem reescrever as palavras do autor.

## Campos e visibilidade

| Superfície | Proposta para o piloto |
|---|---|
| Perfil público | Exibir @username único, nome de exibição, avatar e bio opcionais, além das publicações públicas. Aceitar pseudônimo. Não exigir nome civil, cidade ou foto. |
| Publicação | Exibir autoria, lugar escolhido, fotos preparadas para exibição, texto e datas informadas. Avisar na prévia que qualquer pessoa com o link poderá ver o conteúdo. |
| Área pessoal | Manter privados e-mail, dados de acesso, salvos, rascunhos e histórico de solicitações. Nunca exibir o denunciante ao denunciado. |
| Localização | Não solicitar GPS ao abrir o mapa. A área explorada não compõe o perfil. Não inferir residência ou presença atual pelo último relato. Remover metadados de localização também do avatar. |

Uma publicação pode revelar hábitos mesmo sem GPS. A prévia deve mostrar juntos o nome público, o lugar e a data da experiência. Tornar público um relato não autoriza publicar o histórico de buscas ou o mapa de salvos.

## Entrada e recuperação

**D1b · Decisão confirmada** — O MVP oferece cadastro e login com e-mail e senha ou com Google. Quem escolher Google pode concluir o cadastro sem criar uma senha local.

**Proposta em avaliação** — Para contas com senha, oferecer recuperação por e-mail e exigir confirmação do endereço antes de contribuir. A verificação reduz o risco de usar um endereço de terceiros, mas acrescenta uma etapa à primeira contribuição. Decidir se salvar exige confirmação. Permitir nomes de exibição repetidos e internacionais. Definir separadamente como comparar usernames, permitir mudanças e preservar referências antigas.

Ao sair, remover da tela dados privados da sessão anterior. Se a sessão expirar, pedir nova identificação antes de concluir qualquer alteração. Se outra conta entrar no mesmo dispositivo, não transferir o rascunho ou executar a ação pendente da primeira conta.

## Exclusão e continuidade do lugar

Recomenda-se explicar o impacto e pedir nova confirmação de identidade antes da exclusão. Ao confirmar, encerrar as sessões, tornar perfil, relatos e imagens indisponíveis publicamente e iniciar a exclusão dos dados pessoais. Oferecer um caminho para solicitar exclusão mesmo após perder o acesso à conta.

O lugar compartilhado permanece com as experiências dos demais autores. Se perder o último relato, aplicar D9. Uma correção aprovada pode continuar válida sem expor o nome do colaborador. A retirada pública e a eliminação dos dados armazenados são etapas distintas. Antes do piloto, definir prazos para originais, rascunhos, registros de moderação e cópias de segurança, além da forma de comunicar a conclusão.

## Decisões abertas

| ID | Recomendação | Escolha pendente |
|---|---|---|
| D1a | Leitura pública e perfil mínimo com pseudônimo. | Confirmar campos e se perfis podem ser indexados por buscadores externos. |
| D1c | Se o e-mail do Google coincidir com o de uma conta existente, propor vinculação após o titular confirmar acesso à conta existente. | Definir o fluxo de vinculação e recuperação, inclusive para contas que usam apenas Google. |
| D1d | Solicitar um username único no cadastro pelos dois métodos. | Definir política de username, momento de verificação e como tratar endereços verificados pelo Google. |
| D3a | Manter os dois tipos de salvos privados. | Confirmar se entram juntos no piloto. |
| D5a | Retirar as publicações ao excluir a conta. | Confirmar destino dos relatos, retenção e recuperação de acesso. |
| D5b | Definir o bloqueio antes do lançamento. | Escolher se oculta conteúdo entre contas ou impede interações futuras. A leitura anônima impede prometer invisibilidade de conteúdo público. |

## Critérios de aceite complementares

| ID | Cenário e resultado proposto |
|---|---|
| I01 · A01/A06 | Cancelar a entrada ao salvar mantém o contexto do mapa e não cria vínculo. Retomar após entrar exige confirmar o alvo ainda disponível. |
| I02 · A06 | Tentar recuperar uma conta com endereço conhecido ou desconhecido apresenta a mesma mensagem. Um pedido concluído não pode ser reutilizado. |
| I03 · A07 | Dois perfis podem usar o mesmo nome de exibição. A tentativa simultânea de registrar o mesmo username resulta em uma única reserva. |
| I04 · A07/A13 | Após trocar de conta no mesmo aparelho, usar o botão Voltar não exibe salvos, e-mail ou rascunhos anteriores. |
| I05 · A14 | Moderador consegue ocultar um relato denunciado. Não pode editar o texto do autor nem abrir sua lista de salvos. |
| I06 · A15 | Enviar avatar com GPS e publicar experiência antiga não revela o GPS nem apresenta a visita como presença atual. |
| I07 · A07/A14 | Excluir a conta de um dos dois autores de um lugar encerra suas sessões e retira seu perfil, fotos e relatos dos links públicos. O outro autor e o lugar permanecem. |
| I08 · A06/A10 | Se a sessão expira na prévia, o envio não ocorre. Entrar com outra conta não permite publicar o rascunho anterior. |
| I09 · A06 | Criar uma conta com e-mail e senha, sair e entrar novamente com essas credenciais recupera o mesmo perfil sem exigir Google. |
| I10 · A06 | Criar uma conta com Google, sair e entrar novamente com a mesma conta Google recupera o mesmo perfil sem exigir senha local. |
| I11 · A06 | Cancelar a entrada pelo Google mantém a sessão anônima, preserva o contexto de exploração e permite escolher e-mail e senha. |
