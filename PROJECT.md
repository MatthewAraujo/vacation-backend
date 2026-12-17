# Vacation Backend

A aplicação ativa fica em api/. O código Go na raiz é histórico. Não executar migrações de um projeto contra o outro. Consultar [contexto](CONTEXT.md) e [tarefa atual](TASK.md) ao iniciar o trabalho.

## Organização

- [PRD do produto](docs/produto-v0.1.md) reúne decisões e cenários A01–A19. As propostas identificadas como pendentes ainda precisam de validação.
- Cada fase tem um PRD em docs/PRD-*.md, um índice em docs/tasks/ e um arquivo por tarefa. TASK.md aponta para o índice ativo. Ao encerrar a fase, arquivar o conjunto em docs/archived/ e atualizar os links.
- Registrar decisões técnicas e alternativas em docs/adr/. Manter contratos e exemplos do frontend em docs/contratos/.
- O cliente React em web/ compartilha os contratos públicos da API. Manter a experiência de exploração sincronizada entre mapa e galeria. Executar pnpm build e pnpm test em web/ com a demonstração ativa.

## Desenvolvimento

Monólito modular NestJS e TypeScript. Manter regras independentes do HTTP e acesso ao banco em adaptadores. Compartilhar apenas conceitos usados em mais de um contexto. A aplicação escuta em 127.0.0.1. Ver [instruções locais](README.md).

Em api/, executar pnpm check, pnpm build e pnpm test. Para mudanças de persistência, registrar também as evidências de integração com banco isolado. Diferenciar exemplos, testes com substitutos e resultados de consultas reais. Ao terminar uma tarefa, atualizar índice, evidências e CONTEXT.md.
