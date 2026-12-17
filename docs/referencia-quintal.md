# Quintal Agro Pet como referência para o Vacation

Matthew indicou o [petagro-api](https://github.com/MatthewAraujo/petagro-api/tree/36a0215731821f45d3107fd36ea446f0065616aa) como referência principal de backend. Esta leitura orienta o desenho futuro. Apenas o NestJS está decidido na [ADR 001](adr/001-nestjs.md).

## O que observar no projeto de referência

O PROJECT.md descreve uma aplicação REST em monólito modular, organizada por responsabilidades de negócio. No catálogo, a partir de src/:

- domain/quintalpet/enterprise/entities/category.ts representa a categoria. Serviços próximos tratam regras como prevenção de ciclos.
- domain/quintalpet/application/repositories/catalog-products-repository.ts declara as operações de persistência de produtos.
- infra/database/prisma/repositories/catalog/prisma-catalog-products-repository.ts implementa o acesso a dados. O mapeamento fica em infra/database/prisma/mappers/prisma-product-mapper.ts.
- test/e2e/catalog-admin.e2e-spec.ts exercita a fronteira HTTP. O projeto também distingue testes de domínio, integração e infraestrutura.

## Como aplicar ao cenário A03 do PRD

Proposta para discussão após validar o produto. Manter uma aplicação NestJS. Separar a responsabilidade por reconhecer um lugar, publicar uma experiência e consultar a área visível. Evitar criar um módulo para cada tabela.

1. Lugares mantém a identidade do ponto compartilhado. Publicações valida o vínculo com o lugar e os limites de fotos.
2. Exploração pede à camada de dados uma projeção com agrupamentos e contagens. Aplicar visibilidade e categoria antes de contar. Evitar carregar fotos ou reconstruir cada publicação para desenhar o mapa.
3. Moderação deve conseguir retirar uma publicação de todas as superfícies públicas. Conferir a mesma regra na consulta agregada e na página de detalhe.

| Tipo de teste do Quintal | Exemplo proposto para o Vacation |
|---|---|
| Domínio | Uma edição que deixa o relato sem fotos é rejeitada. |
| Integração | Dois lugares, três posts e quatorze fotos resultam em três publicações. Múltiplas categorias não multiplicam a contagem. |
| Infraestrutura | A imagem pública e a miniatura não preservam GPS. |
| E2E | Visitante explora sem sessão. Após ocultação, o total passa de três a dois e o link antigo deixa de exibir o relato. |

## Decisões independentes

O contrato de produtos do Quintal aceita Prisma.TransactionClient em algumas operações. Isso facilita compartilhar transações, mas vincula a aplicação ao ORM. Antes de adotar a convenção, avaliar uma consulta de mapa em região densa, com filtro e agrupamento, e verificar o plano de execução. Manter detalhes específicos da consulta no adaptador quando possível.

Better Auth com cookies de sessão, Prisma, cache e armazenamento são referências a avaliar separadamente. Não transportar regras de loja, permissões administrativas do catálogo ou infraestrutura sem uma necessidade identificada no PRD.
