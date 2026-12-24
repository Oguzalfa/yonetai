ALTER TABLE people ADD COLUMN kind text NOT NULL DEFAULT 'family' CHECK (kind IN ('owner','tenant','proxy','family'));
CREATE TABLE publications(id uuid primary key default gen_random_uuid(),building text not null references buildings,topic text not null,title text not null,body text not null,route text not null,source text,created timestamptz not null default now(),ends timestamptz,closed boolean not null default false,reminded timestamptz,unique(building,topic,source));
CREATE TABLE inbox(id uuid primary key default gen_random_uuid(),publication uuid not null references publications,person uuid not null references people,seen timestamptz,received timestamptz,accepted timestamptz,voted timestamptz,unique(publication,person));
CREATE INDEX inbox_person ON inbox(person,publication);
CREATE TABLE devices(endpoint text primary key,person uuid not null references people,subscription jsonb not null);
CREATE INDEX devices_person ON devices(person);
CREATE TABLE deliveries(id uuid primary key default gen_random_uuid(),receipt uuid not null references inbox,endpoint text not null references devices on delete cascade,tries smallint not null default 0,retry timestamptz not null default now(),done boolean not null default false);
CREATE INDEX deliveries_due ON deliveries(retry) WHERE NOT done;
GRANT SELECT,INSERT,UPDATE,DELETE ON publications,inbox,devices,deliveries TO yonetir_app;
