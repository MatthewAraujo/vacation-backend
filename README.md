# Vacation Backend

[Projeto](PROJECT.md) · [Contexto](CONTEXT.md) · [Tarefas](TASK.md) · [Plano do MVP](docs/roadmap.md)

O [MVP web](docs/produto-v0.1.md) usa a nova API em [api/](api/). A [ADR 001](docs/adr/001-nestjs.md) registra a escolha de NestJS. O Go na raiz é legado.

[Contribuição e moderação](docs/contratos/contribuicao.md) · [Evidências do piloto](docs/tasks/contribuicao/README.md)

Para executar em portas alternativas, use `VACATION_PORT=5262 VACATION_API_PORT=3262 bash dev.sh` com pnpm disponível e abra http://127.0.0.1:5262. Contas e fotos enviadas são temporárias.

## Demonstração web
[Cadastro](docs/preview/conta.jpg) · [Contas e perfis](docs/contratos/identidade.md). Use apenas contas de teste. Abra o link de confirmação exibido no terminal da demo e entre com a senha cadastrada. A demonstração não persiste contas após o encerramento do banco.

[Desktop](docs/preview/desktop.jpg) · [Mapa no celular](docs/preview/celular.jpg) · [Galeria no celular](docs/preview/galeria.jpg)

O frontend em web/ usa React, TypeScript, Vite e Leaflet. Em Linux com Docker, Node e pnpm, executar na raiz do projeto:

```sh
(cd api && pnpm install --frozen-lockfile --ignore-scripts)
(cd web && pnpm install --frozen-lockfile)
bash dev.sh
```

No Aurora com dependências instaladas, usar `mise exec pnpm@11.9.0 -- bash dev.sh`. Abrir [Vacation](http://127.0.0.1:5261/). A busca aceita Rio de Janeiro. O Vite encaminha /api para 127.0.0.1:3261. Ctrl+C encerra a demonstração. Para ver os lugares do OSM e o acervo do Commons com resumos da Wikipédia (Centro, Santa Teresa e Zona Sul), rode antes em api/ `pnpm osm:fetch` e `pnpm archive:fetch`; os arquivos ficam fora do git e a demonstração os importa ([etapa 8](docs/tasks/conteudo/README.md)).

Em web/, executar `pnpm build` para validar os metadados públicos, tipos e bundle. Para executar `pnpm test` com a demo e Chromium, configure a [caixa de teste](docs/tasks/contas/README.md) nos dois processos. A variável CHROMIUM_PATH aceita um executável alternativo. O build estático exige um proxy equivalente para /api.

As fotos de demonstração têm [créditos e licenças individuais](api/db/archive/photos.json). São cópias de visualização do Wikimedia Commons sem metadados APP1, enquadradas por CSS. A base mundial é uma versão sem atributos de [Natural Earth 1:110m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_admin_0_countries.geojson). A partir de zoom 4, a área visível solicita tiles ao OpenStreetMap. A navegação não pede GPS. Antes de publicar, revisar termos e capacidade do provedor, direitos das fotos e custos.

## Desenvolvimento da API

Ambiente testado com Node 26 e pnpm 11.9.0. No Aurora, use `mise exec pnpm@11.9.0 -- pnpm` no lugar de `pnpm` se o shim estiver sem versão.

```sh
cd api
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm test
pnpm build
pnpm test:integration
pnpm demo
```

A demonstração usa banco PostGIS efêmero, sem porta de banco publicada. Requer Docker local em Linux. Em outro terminal, execute `curl 'http://127.0.0.1:3261/search?q=Rio'`. As [cinco rotas públicas](docs/contratos/mapa.md) usam o catálogo de acervo na demonstração e dados sintéticos nos testes. O servidor HTTP escuta em 127.0.0.1 e aceita PORT. Interromper a demonstração encerra o banco temporário. A carga é exclusiva para o teste isolado.

Para desenvolver com banco previamente preparado, configure VACATION_DATABASE_URL no ambiente local e use `pnpm dev`. Aplique as migrações de [api/db/migrations](api/db/migrations/), de 001 a 011, nessa ordem em banco novo de desenvolvimento, cada uma em transação própria. Sem configuração de banco, GET /health funciona e a leitura retorna 503. Nunca aponte os testes para bancos de uso real.

Use `pnpm bench` para a medição isolada. [Resultados e limites](docs/tasks/exploracao/evidencias.md).

## Histórico do projeto Go

Welcome to the Vacation Backend Application! This application allows users to share photos of their vacation experiences, showcasing beautiful and travel-friendly places around the world.

## Features

- **Photo Sharing**: Users can upload and share photos of their vacation experiences.
- **Discover**: Users can explore the most beautiful and travel-friendly places shared by other users.

## Database scheema

![Schema](schema.png)

## TODO

### DB

- [x] Create Docker DB
- [x] Implement Database Migrations
- [x] Create Schema

### Devops

- [ ] CI/CD
  - [x] Tests for pull request
  - [ ] Continuous Integration setup
  - [ ] Continuous Deployment setup
- [ ] Monitoring setup
- [x] Logging setup

## API

- [ ] Implement user routers.
  - [x] Create User
  - [x] Update User
  - [x] Delete User
- [ ] Implement authentication
  - [x] User login
  - [x] User registration
  - [ ] JWT token generation and validation
- [x] Implement post routers
  - [x] Create Post
  - [x] Update Post
  - [x] Delete Post
- [x] Implement photo uploading
- [x] Implement photo retrieval
