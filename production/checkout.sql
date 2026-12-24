CREATE TABLE card_orders(
 id uuid PRIMARY KEY, charge uuid NOT NULL REFERENCES charges,
 payer uuid NOT NULL REFERENCES people, cents bigint NOT NULL CHECK(cents>0),
 token text UNIQUE NOT NULL, url text, created timestamptz NOT NULL DEFAULT now(),
 checked timestamptz, state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','review','failed','paid','released','conflict')),
 payment_id text UNIQUE, line_id text
);
CREATE UNIQUE INDEX card_active ON card_orders(charge) WHERE state IN ('open','review','paid');
ALTER TABLE charges ADD COLUMN checkout uuid REFERENCES card_orders;
CREATE TABLE card_receipts(
 number bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 charge uuid NOT NULL UNIQUE REFERENCES charges, order_id uuid NOT NULL UNIQUE REFERENCES card_orders,
 building_name text NOT NULL, unit text NOT NULL, period text NOT NULL, cents bigint NOT NULL,
 issued timestamptz NOT NULL DEFAULT now(), payment_id text UNIQUE NOT NULL
);
GRANT SELECT,INSERT,UPDATE ON card_orders TO yonetir_app;
GRANT SELECT,INSERT ON card_receipts TO yonetir_app;
GRANT USAGE ON SEQUENCE card_receipts_number_seq TO yonetir_app;
