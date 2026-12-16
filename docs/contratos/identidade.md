# Conta no cliente web

O Vite encaminha /api/auth para /auth. Os POSTs exigem JSON e Origin da aplicação. O navegador envia o cookie da sessão. As páginas HTML em /conta/ também aceitam formulários sem JavaScript na mesma origem. [Estado e testes](../tasks/contas/README.md).

| Método e caminho em /api/auth | Entrada | Resultado |
|---|---|---|
| GET /me | Cookie opcional | user nulo ou dados privados da sessão. Se houver exclusão em curso, user nulo e pendingUntil com o prazo. |
| GET /availability | username na consulta | available booleano. |
| POST /sign-up/email | email, password, username, birthDate em AAAA-MM-DD e terms com a versão exibida | Cadastro local sem sessão. E-mail repetido recebe a mesma resposta com nome disponível. |
| POST /confirm-email | token | Confirma o endereço sem iniciar sessão. |
| POST /send-verification-email | email | Reenvia confirmação. |
| POST /sign-in/email | email, password | Sessão após confirmação. Se pending for verdadeiro, encaminhar para /conta/. |
| POST /sign-out | Objeto vazio | Encerra a sessão atual. |
| POST /profile | username fixo, displayName e bio opcional | Nome de 1 a 50 caracteres e bio de até 200. |
| GET /profiles/{username} | Identificador | username, displayName e bio. Retorna 404 para perfil oculto. |
| POST /change-password | currentPassword, newPassword | Encerra as outras sessões. |
| POST /change-email | password, newEmail | Pede confirmação no novo endereço e avisa o anterior após a troca. |
| POST /request-password-reset | email | Solicita recuperação. |
| POST /reset-password | token, newPassword | Altera a senha e revoga sessões. |
| POST /delete-user | password, confirm igual a EXCLUIR | Oculta a conta, encerra todas as sessões e inicia prazo de 14 dias. |
| POST /cancel-deletion | Objeto vazio | Exige nova sessão e prazo vigente. |

Os links abrem /conta/confirmar/ e /conta/senha/ e exigem envio do formulário. A demonstração prepara as migrações 001 a 005 em banco temporário. O modo persistente exige VACATION_DATABASE_URL, VACATION_AUTH_SECRET e VACATION_WEB_ORIGIN. O worker usa VACATION_SMTP_URL e VACATION_MAIL_FROM. Configurar fora do repositório. O cadastro em banco persistente está fechado.
