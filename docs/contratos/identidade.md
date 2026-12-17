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

Os links abrem /conta/confirmar/ e /conta/senha/ e exigem envio do formulário. A demonstração prepara as migrações 001 a 005 em banco temporário. O modo persistente exige VACATION_DATABASE_URL, VACATION_AUTH_SECRET e VACATION_WEB_ORIGIN. O worker usa VACATION_SMTP_URL e VACATION_MAIL_FROM. Configurar fora do repositório.

## Registro de acesso e IP real (MAT-77)

Todo pedido à API, menos `/health`, entra em `vacation_auth.access_log` com IP, data e hora, conta (quando há sessão válida) e rota (método e caminho, sem a consulta). Decisão de Matthew em 17/12/2026, pelo Marco Civil da Internet (art. 15): os registros ficam no banco do app, entram nos backups e o worker apaga os que passaram de 6 meses. Não têm chave estrangeira para a conta, então duram os 6 meses mesmo depois da exclusão. A API grava em lotes a cada 2 s e grava o que falta ao desligar.

`VACATION_TRUSTED_PROXIES` (inteiro de 0 a 5, padrão 0) informa quantos proxies confiáveis ficam na frente da API. Com 0, vale o endereço da conexão. Com N, vale o item de `X-Forwarded-For` N posições antes da conexão; itens anteriores, que o cliente pode escrever, são ignorados. O mesmo IP vale para o limite de tentativas de entrada. Antes de publicar, confirmar quantos saltos a Vercel e a Railway acrescentam (provavelmente 2) e configurar o valor no ambiente da API. O cadastro em banco persistente está fechado.
