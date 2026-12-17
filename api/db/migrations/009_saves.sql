-- Etapa 6: "Mais salvos" conta quantas pessoas salvaram cada publicação (RN-DSC-08).
SET LOCAL search_path=vacation,public;
CREATE INDEX bookmark_target ON bookmark(kind,target);
