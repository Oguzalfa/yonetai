-- Apply once after checkout.sql. Historical balances remain dues by default.
CREATE TABLE dues_exemptions(
 building text NOT NULL REFERENCES buildings,
 unit text NOT NULL,
 from_period text NOT NULL CHECK(from_period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 to_period text CHECK(to_period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND to_period>=from_period),
 reason text NOT NULL CHECK(length(trim(reason))>0),
 PRIMARY KEY(building,unit,from_period)
);
GRANT SELECT ON dues_exemptions TO yonetir_app;
ALTER TABLE charges
 ADD COLUMN charge_type text NOT NULL DEFAULT 'dues',
 ADD COLUMN invoice_date date,
 ADD COLUMN waived_at timestamptz,
 ADD CONSTRAINT charge_type_dates CHECK(
   (charge_type='dues' AND invoice_date IS NULL)
   OR (charge_type='central' AND invoice_date IS NOT NULL AND due=invoice_date+2)
 ),
 ADD CONSTRAINT charge_waiver CHECK(
   waived_at IS NULL OR (charge_type='dues' AND paid IS NULL AND checkout IS NULL AND card_url IS NULL)
 ),
 DROP CONSTRAINT charges_building_unit_period_key,
 ADD CONSTRAINT charges_period_type_key UNIQUE(building,unit,period,charge_type);
