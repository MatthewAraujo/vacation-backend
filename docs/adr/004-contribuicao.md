# ADR 004 · Contribuição no piloto local

Estado experimental. As regras de produto seguem abertas para validação.

O monólito NestJS reprocessa JPEG, PNG e WebP com Sharp e grava a versão WebP no PostgreSQL. Limites de 5 MiB por arquivo, 32 megapixels e 1920 px na saída reduzem o custo por foto. A transação mantém texto, ordem e fotos consistentes. A leitura pela API verifica a visibilidade inclusive para o acervo. O banco e os backups crescem com a quantidade de fotos. Medir armazenamento, memória concorrente e tráfego antes de escolher armazenamento de objetos e definir o orçamento D10.

Novos pontos e correções passam por revisão humana. Nome igual sem distinguir maiúsculas em até 50 m bloqueia duplicatas na aprovação. Grafias distintas exigem revisão e homônimos próximos podem gerar falsos positivos. A versão da linha impede aplicar uma correção desatualizada. A fila exige um moderador designado e pode atrasar a primeira publicação.

A exclusão de conta retira relatos, fotos e salvos do autor e preserva lugares compartilhados. Validar retenção e política de backups antes de operar com dados reais. A declaração do autor e a denúncia apoiam a moderação, sem garantia automática de autenticidade.
