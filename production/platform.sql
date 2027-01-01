-- Upgrade existing installations. The primary manager index stays in force.
ALTER TABLE public.people
  DROP CONSTRAINT people_role_check,
  DROP CONSTRAINT people_check,
  ADD CONSTRAINT people_role_check CHECK (role IN ('admin','resident','platform')),
  ADD CONSTRAINT people_check CHECK ((role='admin') OR (role='resident' AND unit IS NOT NULL) OR (role='platform' AND unit IS NULL AND phone IS NOT NULL));
