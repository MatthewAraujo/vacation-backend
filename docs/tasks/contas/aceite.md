# Etapa 2 · Contas e perfis

Plano de testes para desenvolvimento. Usar relógio controlado, banco isolado e caixa de e-mail de teste. Os cenários com † cobrem as regras RN-USR-09 a 13 aprovadas em 16 de dezembro de 2026. Nenhum cenário autoriza abertura pública ou exclusão de dados reais.

## 1. Dados

- Tentar gravar simultaneamente Maria e maria com e-mails diferentes. Somente uma transação deve concluir. Repetir com usuários diferentes e o mesmo e-mail em caixas diferentes.
- Recusar admin, suporte, moderador e o nome do produto em combinações de maiúsculas e minúsculas.
- † Aceitar 3 e 20 caracteres ASCII alfanuméricos ou sublinhado. Recusar 2, 21, acento, espaço e hífen. Tentar alterar o identificador por envio direto e verificar que o endereço original permanece válido.

## 2. Fila

- Com dois consumidores, simular falha antes da entrega e depois sucesso. Observar uma entrega e nenhuma nova tentativa após sucesso. Simular separadamente queda após aceite pelo SMTP e antes da gravação do sucesso. Documentar o risco de duplicação nessa janela.
- Disparar quatro pedidos concorrentes para o mesmo endereço em caixas diferentes. Conferir no máximo três envios em uma hora, incluindo reenvios e recuperação. Em desenvolvimento conferir a saída no terminal.

## 3. Cadastro

- † Testar aniversário de 18 anos hoje e amanhã. No segundo caso verificar ausência de conta e tarefa de envio. Nos dois casos procurar a data de nascimento também em filas, logs e sessão.
- Comparar resposta HTTP e página final para e-mail novo e já usado com nomes disponíveis distintos. Conferir aviso ao titular existente e ausência de alteração da senha.
- † Antes da confirmação recusar login. Abrir o link com GET e verificar que nada mudou. Confirmar com POST, verificar ausência de sessão autenticada e entrar manualmente. Repetir com link vencido após três dias e verificar reenvio. Executar limpeza aos sete dias e preservar contas confirmadas.

## 4. Entrada e senha

- Errar dez vezes por endereço em 15 minutos e testar bloqueio na 11ª tentativa mesmo com senha correta. Repetir com 50 erros por IP em uma hora distribuídos entre contas. Testar liberação após cada janela e ignorar IP forjado pelo cliente.
- Voltar à página de origem com filtros. Recusar destinos externos absolutos e iniciados por //, inclusive codificados.
- Recusar senha comum e senha de 11 caracteres. Aceitar senha incomum com 12 letras. Comparar recuperação de endereço cadastrado e desconhecido. Testar link consumido e link com mais de uma hora.
- Abrir duas sessões. Trocar senha em uma e verificar que só essa permanece válida. Verificar expiração em 30 dias.

## 5. Perfil e conta

- Abrir /@usuario como visitante, titular e terceiro. Conferir inicial, estado vazio, bio literal com HTML, ausência de e-mail e edição visível apenas ao titular. Forjar identificador de terceiro no formulário e conferir que o perfil dele permanece intacto.
- Testar nomes com 0, 1, 50 e 51 caracteres e bios com 200 e 201. Exigir senha para troca de e-mail, manter endereço antigo até confirmação do novo e verificar aviso ao antigo.

## 6. Exclusão

- † Recusar senha incorreta. Após pedido válido, verificar 404 imediato, encerramento de todas as sessões e reserva do nome. Entrar antes de 14 dias e conferir que somente o cancelamento explícito restaura o perfil.
- † Em outra conta testar o limite de 14 dias antes da próxima limpeza. Impedir reativação. Rodar a rotina duas vezes e conferir no 15º dia a liberação do nome e ausência de dados pessoais também em tarefas, sessões e contadores. Conferir separadamente a retenção dos registros de acesso.

## 7. Termos e privacidade

- Abrir ambas as páginas sem sessão. Conferir indicação de rascunho e canal de acesso e exclusão para quem não tem conta. Recusar cadastro sem aceite. Publicar nova versão em teste e conferir que a versão e o instante do aceite anterior permanecem intactos.

## Percurso completo

Em 390 px, repetir cadastro, confirmação, entrada, edição e exclusão com e sem JavaScript. Com JavaScript conferir disponibilidade durante a digitação. Nos dois modos verificar navegação por teclado, foco, rótulos, anúncio de erros pelo leitor de tela e ausência de rolagem horizontal. Reabrir conteúdo público após sair.
