# Etapa 1 · Base

16 de dezembro de 2026 · Preparação local concluída, falta o servidor

Pela [Especificação 0.2](https://claude.ai/artifact/L7Gmo1b9o8XJLbKe5RQY2d), a etapa 1 entrega projeto, banco, publicação automática e backup. Ela fica pronta quando um backup é restaurado com sucesso em outra máquina e o tempo de resposta é medido a partir do Rio.

## Feito sem servidor

| Entrega | Evidência |
|---|---|
| CI | [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) roda verificação, testes unitários, integração em PostGIS, benchmark do mapa, backup, imagem, build da web e cenários de navegador em cada PR e em main. O workflow antigo, do Go, só roda em `master` e nunca dispara. |
| Contêiner | [api/Dockerfile](../../../api/Dockerfile): uma imagem para a API e o worker, como usuário `node`. `pnpm test:image` sobe os dois contra um banco descartável e consulta a API. `VACATION_HOST` permite escutar em 0.0.0.0 dentro do contêiner; fora dele, o padrão continua 127.0.0.1. |
| Backup | [ops/backup](../../../ops/backup/README.md): dump diário buscado pelo Aurora, conferido por restauração e guardado 30 dias. `pnpm test:backup` exercita o caminho completo localmente. |

## Falta, com OK de Matthew

- Contratar o servidor. A especificação estima um Hetzner CPX32, por cerca de US$ 42 por mês.
- Configurar banco, API, worker e Caddy no servidor, além do registro de acesso de 6 meses exigido pelo Marco Civil.
- Instalar a chave e o timer do backup e restaurar uma cópia no Aurora.
- Medir o tempo de resposta a partir do Rio.
- Publicação automática: CI aprovado em main atualiza o servidor.
