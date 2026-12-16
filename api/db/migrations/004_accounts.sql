CREATE UNIQUE INDEX unique_email_folded ON vacation_auth."user" (lower(email));
ALTER TABLE vacation.profile_public ADD COLUMN bio text NOT NULL DEFAULT '' CHECK (char_length(bio)<=200);
ALTER TABLE vacation_auth."user"
 ADD COLUMN terms_version text, ADD COLUMN terms_at timestamptz,
 ADD COLUMN confirmed_at timestamptz;
CREATE TABLE vacation_auth.attempt (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 address text NOT NULL, client text NOT NULL, at_time timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attempt_address ON vacation_auth.attempt(address,at_time);
CREATE INDEX attempt_client ON vacation_auth.attempt(client,at_time);
CREATE TABLE vacation_auth.outbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 recipient text NOT NULL, flow text NOT NULL, token text NOT NULL,
 created timestamptz NOT NULL DEFAULT now(), available timestamptz DEFAULT now(),
 attempts int NOT NULL DEFAULT 0
);
CREATE INDEX recipient_window ON vacation_auth.outbox(recipient,created);
CREATE FUNCTION vacation_auth.account_events() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN
   DELETE FROM vacation_auth.outbox WHERE recipient=lower(OLD.email);
   DELETE FROM vacation_auth.attempt WHERE address=lower(OLD.email);
   DELETE FROM vacation_auth.verification WHERE value=OLD.id;
   RETURN OLD;
 END IF;
 IF NEW."emailVerified" AND (TG_OP='INSERT' OR NOT OLD."emailVerified" OR NEW.email<>OLD.email) THEN
   NEW.confirmed_at=now();
 END IF;
 IF TG_OP='UPDATE' AND NEW.email<>OLD.email THEN
   PERFORM pg_advisory_xact_lock(hashtextextended('mail:' || lower(OLD.email),0));
   INSERT INTO vacation_auth.outbox(recipient,flow,token)
     SELECT lower(OLD.email),'changed','' WHERE
     (SELECT count(*) FROM vacation_auth.outbox WHERE recipient=lower(OLD.email) AND created>now()-interval '1 hour')<3;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER account_events BEFORE INSERT OR UPDATE OR DELETE ON vacation_auth."user"
 FOR EACH ROW EXECUTE FUNCTION vacation_auth.account_events();
CREATE FUNCTION vacation_auth.create_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.terms_version IS NOT NULL THEN
   INSERT INTO vacation.profile_public(id,username,display_name) VALUES(NEW.id,NEW.name,NEW.name);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER create_profile AFTER INSERT ON vacation_auth."user"
 FOR EACH ROW EXECUTE FUNCTION vacation_auth.create_profile();
