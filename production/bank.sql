CREATE TABLE bank_entries(
 building text NOT NULL REFERENCES buildings, fingerprint text NOT NULL,
 reference_key text, account text NOT NULL, booked date NOT NULL, cents bigint NOT NULL,
 charge uuid REFERENCES charges, expense text, category text NOT NULL,
 actor uuid NOT NULL REFERENCES people, created timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(building,fingerprint), UNIQUE(building,reference_key), UNIQUE(charge),
 CHECK ((cents>0 AND charge IS NOT NULL AND expense IS NULL) OR
        (cents<0 AND charge IS NULL AND expense IS NOT NULL))
);
ALTER TABLE charges ADD COLUMN card_url text UNIQUE;
GRANT SELECT,INSERT ON bank_entries TO yonetir_app;
