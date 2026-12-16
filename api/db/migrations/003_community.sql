SET LOCAL search_path=vacation,public;
ALTER TABLE media ADD COLUMN image bytea;
CREATE UNIQUE INDEX media_link ON media(url) WHERE image IS NOT NULL;
CREATE TABLE moderator (user_id text PRIMARY KEY REFERENCES vacation_auth."user" ON DELETE CASCADE);
CREATE TABLE bookmark (
 user_id text REFERENCES vacation_auth."user" ON DELETE CASCADE,
 kind text CHECK(kind IN ('place','post')), target text, created_at timestamptz DEFAULT now(),
 PRIMARY KEY(user_id,kind,target)
);
CREATE TABLE review (
 id uuid PRIMARY KEY, reporter text REFERENCES vacation_auth."user" ON DELETE SET NULL,
 kind text NOT NULL CHECK(kind IN ('place','post','proposal','correction')),
 target text NOT NULL, reason text NOT NULL, payload jsonb,
 outcome text, created_at timestamptz DEFAULT now(), decided_at timestamptz
);
CREATE INDEX review_pending ON review(created_at) WHERE outcome IS NULL;
CREATE UNIQUE INDEX one_proposal ON review(lower(payload->>'name'),(payload->>'lat'),(payload->>'lon')) WHERE kind='proposal' AND outcome IS NULL;
CREATE FUNCTION vacation.erase_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM vacation.media WHERE post_id IN (SELECT id FROM vacation.post WHERE author_id=OLD.id);
 DELETE FROM vacation.bookmark WHERE kind='post' AND target IN (SELECT id FROM vacation.post WHERE author_id=OLD.id);
 DELETE FROM vacation.post WHERE author_id=OLD.id;
 DELETE FROM vacation.profile_public WHERE id=OLD.id;
 UPDATE vacation.review SET reason='Conta excluída',payload=NULL,outcome=coalesce(outcome,'cancelled') WHERE reporter=OLD.id AND kind IN ('proposal','correction');
 RETURN OLD;
END $$;
CREATE TRIGGER erase_profile BEFORE DELETE ON vacation_auth."user" FOR EACH ROW EXECUTE FUNCTION vacation.erase_profile();
CREATE TABLE archive_photo(item_id text PRIMARY KEY REFERENCES archive_item, bytes bytea NOT NULL);
INSERT INTO category VALUES ('history','História'),('nature','Natureza'),('architecture','Arquitetura'),('culture','Arte e cultura'),('beach','Praias'),('cafes','Cafés'),('food','Gastronomia'),('sights','Pontos turísticos'),('parks','Parques'),('stays','Hospedagem'),('trails','Trilhas'),('hidden','Lugares escondidos') ON CONFLICT DO NOTHING;
