# Backup do banco

Decisão de 16/12/2026 (Matthew): o dump diário vai para o Aurora, sem R2 por enquanto.

O Aurora busca o dump: o servidor não acessa o Aurora, e nada no Aurora fica exposto. A cada busca, o dump é restaurado num PostGIS descartável e conferido antes de ser guardado. As cópias ficam 30 dias, como pede a Especificação 0.2.

| Arquivo | Onde roda | O que faz |
|---|---|---|
| [server-dump.sh](server-dump.sh) | Servidor | Comando forçado da chave de backup: escreve o `pg_dump` no stdout |
| [aurora-pull.sh](aurora-pull.sh) | Aurora | Busca, confere, guarda em `/srv/aurora/backups/vacation` e apaga cópias com mais de 30 dias |
| [restore-check.sh](restore-check.sh) | Qualquer máquina com Docker | Restaura um dump e confere contagens e resumo do mapa |
| [systemd/](systemd/) | Aurora | Serviço e timer diário às 04:00 de Brasília |

## Por que fora do restic do Aurora

O restic do Aurora guarda cópias mensais por 6 meses. Se os dumps entrassem nele, uma conta excluída continuaria guardada por até 6 meses. A pasta `/srv/aurora/backups/vacation` não está na lista do restic. A contrapartida é que esses dumps não vão para a cópia externa da estação. A cópia primária continua sendo o banco no servidor.

## Teste local

Em api/, `pnpm test:backup` sobe um banco descartável, usa um `ssh` falso que chama server-dump.sh e verifica:

- contagens iguais entre o original e a restauração;
- retenção de 30 dias;
- permissões 0600 nos arquivos e 0700 na pasta;
- recusa de um dump truncado, sem deixar arquivo.

## Instalação (quando o servidor existir)

Cada passo muda credenciais ou acesso SSH e exige o OK de Matthew.

1. No Aurora, gerar a chave em `/srv/aurora/secrets/vacation-backup.key` (0600).
2. No servidor, criar o usuário `vacation-backup` com acesso ao Docker e, no `authorized_keys` dele, uma única linha:
   `command="/opt/vacation/ops/backup/server-dump.sh",restrict ssh-ed25519 AAAA… aurora-backup`.
   O `restrict` corta shell, túneis e terminal. O acesso ao Docker equivale a root no servidor; a chave fica limitada ao dump pelo comando forçado.
3. No Aurora, criar `/srv/aurora/secrets/vacation-backup.env` (0600) com `VACATION_BACKUP_HOST=vacation-backup@<servidor>`.
4. Instalar e ativar `systemd/vacation-backup-pull.{service,timer}` e rodar o serviço uma vez à mão.
5. Restaurar uma cópia no Aurora com restore-check.sh e registrar o resultado. É o critério da etapa 1.

Restaurar uma cópia de até 14 dias traz junto os pedidos de exclusão, e a rotina diária apaga essas contas de novo. Para cópias mais antigas, conferir as exclusões feitas depois delas.
