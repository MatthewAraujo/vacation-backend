# ADR 001 — Novo backend em NestJS

**Aceita por Matthew em 15 de dezembro de 2026.**

## Contexto

Matthew já mantém vários projetos em NestJS. Manter o backend de Vacation em Go exigiria alternar ferramentas e práticas de desenvolvimento. A revisão do domínio também muda o vínculo geográfico das fotos para um lugar compartilhado por várias publicações.

## Decisão

Construir o novo backend em NestJS. Encerrar o desenvolvimento de funcionalidades em Go e preservar a implementação existente para consulta. O [PRD v0.1](../produto-v0.1.md) orienta os comportamentos a validar. As rotas e tabelas antigas não definem o novo contrato.

O [Quintal Agro Pet](../referencia-quintal.md) é a referência principal para avaliar convenções de backend.

## Consequências

A equipe poderá reaproveitar convenções dos demais projetos. A reescrita exige validar novamente os fluxos existentes, em especial autenticação e autorização de autoria. Antes de substituir qualquer serviço ou remover arquivos, levantar consumidores da API antiga e dados que precisem de migração.

A escolha do framework não define persistência, ORM, armazenamento de fotos, plataforma de execução ou estrutura de módulos. Essas decisões ficam para o desenho técnico.
