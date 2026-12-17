# MVP web — contribuição e retorno

Objetivo do piloto local: com perfil, localizar ou propor um lugar, enviar fotos, conferir a prévia e rever o relato no mapa. A galeria usa a primeira foto. A edição conserva a data original. Só o titular pode alterar e excluir. Ver [publicações](publicacoes.md), [governança](governanca-lugares.md) e [privacidade](identidade-privacidade.md).

Propostas reversíveis para teste: validar JPEG, PNG e WebP de até 5 MiB por arquivo e 10 arquivos. Reprocessar para WebP de até 1920 px no servidor e manter apenas a versão pública no PostgreSQL. Usar busca por nome e proximidade e encaminhar novos pontos e correções à moderação. Manter salvos privados, sem coleções. Sem promoção automática de usuários a moderadores. Exclusão de conta remove fotos e relatos do titular e preserva lugares. Estas escolhas não encerram D3 a D6.

## Aceite
Cobrir A07–A16 com banco isolado, dois autores, um moderador de teste, retirada de imagem por URL, proteção do lugar e retorno pela web. Não usar dados de produção. Ver [tarefas](tasks/contribuicao/README.md).
