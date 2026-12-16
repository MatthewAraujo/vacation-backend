# Contribuição e retorno

[PRD](../../PRD-contribuicao.md)

- [C01 · Sugerir lugar e correção, evitar duplicidade (A08–09)](C01.md)
- [C02 · Criar, consultar, editar e excluir relato com fotos (A10–12, A15–16)](C02.md)
- [C03 · Salvar e remover lugar ou relato de forma independente (A13)](C03.md)
- [C04 · Denunciar e moderar sem expor dados privados (A14–16)](C04.md)
- [C05 · Gestão de conta e validação integrada (A06–07)](C05.md)

## Resultado do piloto local em 16/12/2026

C01 a C05 implementadas. [Contrato](../../contratos/contribuicao.md) e [decisões provisórias](../../adr/004-contribuicao.md).

- C01 e C04 — [integração](../../../api/test/integration/community.spec.ts) com banco isolado e moderador de teste. Nenhum privilégio concedido na demonstração.
- C02 e C03 — [jornada web](../../../web/tests/contribute.spec.ts) com edição, salvos, denúncia e retirada de conteúdo.
- C05 — exclusão pelo navegador e [verificação e recuperação](../../../api/test/integration/mail.spec.ts) com entrega em memória.

A suíte completa passou com 19 testes unitários, 26 de integração e 10 no Chromium. Pendências de lançamento no [contexto](../../../CONTEXT.md).
