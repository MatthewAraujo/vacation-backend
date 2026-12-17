-- MAT-77 · Registros de acesso (Marco Civil da Internet, art. 15). Decisão de Matthew
-- em 17/12/2026: no próprio banco, em tabela separada com IP, data e hora, conta e
-- rota; apagados após 6 meses pelo worker e incluídos nos backups.
SET LOCAL search_path=vacation_auth,public;

CREATE TABLE access_log(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL,
 ip inet NOT NULL,
 -- Sem chave estrangeira: o registro precisa durar os 6 meses mesmo se a conta for excluída.
 account_id text,
 -- Método e caminho, sem a consulta (?...), para não guardar o que a pessoa buscou.
 route text NOT NULL CHECK(length(route) BETWEEN 1 AND 300 AND route !~ '[?#]')
);
CREATE INDEX access_log_at ON access_log(at);
CREATE INDEX access_log_account ON access_log(account_id, at) WHERE account_id IS NOT NULL;
CREATE INDEX access_log_ip ON access_log(ip, at);
