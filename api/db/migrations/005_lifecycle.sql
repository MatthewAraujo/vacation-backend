SET LOCAL search_path=vacation,public;
ALTER TABLE vacation_auth."user"
 ADD COLUMN adult_at timestamptz,
 ADD COLUMN deletion_at timestamptz;
CREATE INDEX due_deletions ON vacation_auth."user"(deletion_at) WHERE deletion_at IS NOT NULL;
CREATE INDEX due_unconfirmed ON vacation_auth."user"("createdAt") WHERE NOT "emailVerified";

CREATE FUNCTION vacation_auth.lifecycle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF NEW.terms_version IS NOT NULL THEN
     NEW.adult_at=now();
   END IF;
   RETURN NEW;
 END IF;
 IF NOT OLD."emailVerified" AND NEW."emailVerified" AND OLD."createdAt" <= now()-interval '7 days' THEN
   RAISE EXCEPTION 'Expired registration';
 END IF;
 IF OLD.deletion_at IS NULL AND NEW.deletion_at IS NOT NULL THEN
   DELETE FROM vacation_auth.session WHERE "userId"=OLD.id;
   DELETE FROM vacation_auth.verification WHERE value=OLD.id;
   UPDATE vacation_auth.outbox SET available=NULL,token='' WHERE recipient=lower(OLD.email);
 END IF;
 IF OLD.deletion_at IS NOT NULL AND NEW.email<>OLD.email THEN
   RAISE EXCEPTION 'Account pending deletion';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER lifecycle BEFORE INSERT OR UPDATE ON vacation_auth."user"
 FOR EACH ROW EXECUTE FUNCTION vacation_auth.lifecycle();

CREATE VIEW visible_profile AS
 SELECT a.* FROM profile_public a LEFT JOIN vacation_auth."user" u ON u.id=a.id
 WHERE u.id IS NULL OR (u."emailVerified" AND u.deletion_at IS NULL);
CREATE OR REPLACE VIEW public_post AS
 SELECT p.*, m.url AS cover, m.alt, a.username
 FROM post p JOIN place l ON l.id=p.place_id AND l.visible
 JOIN visible_profile a ON a.id=p.author_id
 JOIN LATERAL (SELECT url,alt FROM media WHERE post_id=p.id ORDER BY position LIMIT 1) m ON true
 WHERE p.visible;

CREATE FUNCTION vacation_auth.redact_reports() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE vacation.review SET reason='Conta excluída',payload=NULL
 WHERE reporter=OLD.id AND kind IN ('place','post');
 RETURN OLD;
END $$;
CREATE TRIGGER redact_reports BEFORE DELETE ON vacation_auth."user"
 FOR EACH ROW EXECUTE FUNCTION vacation_auth.redact_reports();
