# Identidade web
[Etapa 2 em desenvolvimento](../contas/README.md) · A tabela abaixo registra a versão anterior do piloto.

[PRD da fase](../../PRD-identidade.md) · [Plano](../../roadmap.md)

| Tarefa | Dependências | Estado |
|---|---|---|
| [I01 · Sessões e senha](I01.md) | Base NestJS | Concluída |
| [I02 · Perfil do titular](I02.md) | I01 | Implementada com regras provisórias |
| [I03 · Google](I03.md) | I01 | Redirecionamento e cancelamento testados. Falta autorização real |
| [I04 · Conta na web](I04.md) | I01–03 | Validada com e-mail e senha |
| [I05 · Ciclo da conta](I05.md) | D1c, D1d e D5a | Implementado localmente, produção pendente |

[Contrato de identidade](../../contratos/identidade.md) · [ADR 003](../../adr/003-identidade.md) · [Prévia do cadastro](../../preview/conta.jpg)

Evidência de 16 de dezembro de 2026 — 19 testes locais, 24 de integração e 9 no navegador passaram. A integração simula o início e o cancelamento do OAuth sem enviar credenciais ao Google. O navegador valida o fluxo de senha, perfil anônimo sem e-mail e retorno à exploração no celular.
