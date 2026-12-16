# ADR 003 — Identidade web

**Implementada para a demonstração local.** Usar Better Auth com PostgreSQL e cookie de sessão, em linha com o Quintal. O serviço do módulo Identity importa a biblioteca ESM de forma assíncrona no NestJS. O adaptador Node recebe a requisição antes do parser de JSON global. O proxy mantém uma origem para a aplicação.

## Limites

O banco separa vacation_auth da projeção vacation.profile_public. A sessão determina o titular. A projeção nasce quando a pessoa escolhe o identificador. A leitura pública só seleciona username e displayName. A API de acesso não devolve o token em JSON ao frontend.

Mantemos apenas as rotas descritas no [contrato](../contratos/identidade.md). A biblioteca administra senhas e sessões. Manter uma lista de rotas permitidas requer atualizar o adaptador quando adicionarmos recuperação ou verificação. A vinculação automática entre métodos permanece desativada até resolver D1c.

A demonstração cria um segredo em memória por processo e usa PostGIS descartável. Em ambiente persistente, a configuração exige segredo estável e a migração 002. Validar limites de requisição, entrega de e-mail, políticas de exclusão e comportamento de sessões antes de publicar.
