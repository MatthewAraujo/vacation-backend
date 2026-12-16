# ADR 002 — Leitura geográfica

**Decisão técnica desta fase** — PostgreSQL com PostGIS e consultas parametrizadas via pg na leitura. MapReader isola a implementação. Prisma continua uma opção para outras operações. O ganho observado aqui é reduzir o código e a configuração da consulta espacial. A comparação não demonstra superioridade de desempenho de um cliente sobre o outro.

## Evidências da T02

Amostra com 64.440 pontos e índice GiST em PostgreSQL 17.5 e PostGIS 3.5. O cliente direto e Prisma 7.10.1 com adaptador pg receberam o mesmo SQL estático com argumentos separados. Ambos devolveram os mesmos 121 IDs em cada janela. A janela comum usou um acesso ao índice e a travessia do antimeridiano usou dois. Os tempos de EXPLAIN medem execução no banco. O serviço com pg usa um pool sem outro processo e dispensa geração de cliente. O custo dessa escolha é manter SQL e mapeamentos explícitos.

[Planos originais](002-benchmark.txt) · [Experimento](../../api/db/bench/compare.cjs) · [Migração](../../api/db/migrations/001_read.sql)

Para reproduzir em api/, copiar compare.cjs e schema.prisma de db/bench para uma pasta temporária separada. Nela, instalar prisma, @prisma/client e @prisma/adapter-pg na versão 7.10.1 e pg 8. Executar `npx prisma generate --schema schema.prisma`. De volta em api/, usar `bash scripts/db-test.sh node /caminho/temporario/compare.cjs`. As dependências do experimento não fazem parte do servidor.

## Esquema lógico para leitura

| Relação | Campos e restrições principais |
|---|---|
| place | id PK, name obrigatório, point geometry(Point,4326) obrigatório com longitude em X, latitude em Y, visibility. Índice GiST no ponto. |
| category e place_category | category.id PK, name. Vínculo com FKs place_id e category_id e chave composta, índice inverso por categoria. |
| profile_public | Projeção do autor com id e username único para leitura. Excluir e-mail, credenciais e salvos. |
| post | id PK, place_id e author_id obrigatórios, title e body opcionais, experience_date opcional em texto com precisão de ano, mês ou dia, published_at e visibility. Índice por lugar, visibilidade, publicação e id para desempate. |
| media | id PK, post_id FK, posição de 1 a 10 única por post, chave da imagem pública e texto alternativo. Na publicação exigir ao menos uma foto pronta. |
| archive_item | id PK, place_id FK, fonte, identificador externo, crédito, origem, licença, referência da foto e estado de autorização. Impedir duplicação por fonte e identificador. |

Escopo restrito à leitura. Autenticação, salvos, denúncias e gravação terão desenhos próprios. Não confundir uma projeção pública de autor com a identidade de acesso.

## Estratégia de consulta

Filtrar lugares públicos pela área antes de agregar. Dividir a janela que atravessa o antimeridiano e deduplicar por lugar. Usar existência de categoria para filtrar. Contar posts públicos por lugar antes de combinar com acervo. Evitar joins que multipliquem posts por fotos. A capa segue D7f. Agregar por zoom sem transferir o mundo inteiro para o processo Node.

Comparar resultados e planos com uma área densa, mundo inteiro e área vazia. Uma leitura mundial pode exigir pré-agregação. Medir antes de assumir seu custo de manutenção. Toda otimização deve respeitar ocultações e mudanças de visibilidade.
