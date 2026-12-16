# ADR 006 · Hospedagem

16 de dezembro de 2026 · Direção definida, execução adiada

## Decisão

Matthew decidiu publicar a web na Vercel e a API, o worker e o banco na Railway, mas só depois de construir o app. Até lá, tudo roda no Aurora e fica acessível só pela rede privada (Tailscale). Isso substitui o servidor Hetzner da Especificação 0.2.

Não abrir o Aurora à internet: ele guarda acesso à produção do trabalho de Matthew.

## O que já está pronto para isso

- Web e API já estão separadas em web/ e api/. A web chama a API por caminhos relativos (`/api/...`) e usa as páginas de conta servidas pela API (`/conta/`, `/@usuario`, `/termos/`, `/privacidade/`).
- [api/Dockerfile](../../api/Dockerfile) gera uma imagem para a API e o worker. Na Railway, serão dois serviços com a mesma imagem e comandos diferentes.

## O que fazer na hora de publicar

- Na Vercel, encaminhar `/api/*` e as páginas de conta para a Railway (rewrites no vercel.json). O navegador vê um site só: os cookies de sessão seguem próprios do site e os formulários continuam funcionando sem JavaScript. Chamar a API em outro domínio quebraria a sessão em navegadores que bloqueiam cookies de terceiros.
- Confirmar o PostgreSQL com PostGIS na Railway.
- O limite de tentativas usa o endereço do socket. Atrás da Vercel e da Railway, passar a usar o IP do cabeçalho repassado pelos proxies, aceitando só o deles.
- Backup: em vez do comando forçado por SSH, o Aurora roda `pg_dump` pela conexão TLS do banco com um usuário só de leitura. A conferência e a retenção de 30 dias continuam iguais ([ops/backup](../../ops/backup/README.md)).
- Registro de acesso de 6 meses (Marco Civil): Vercel e Railway guardam registros por pouco tempo. Enviar para armazenamento próprio.
- Fotos: hoje ficam no banco e são enviadas pela API. Rever junto com a etapa 5, por causa do limite de tamanho das requisições e do custo de armazenamento do banco.
- Os critérios da etapa 1 (backup restaurado em outra máquina e tempo medido a partir do Rio) ficam para essa fase.
