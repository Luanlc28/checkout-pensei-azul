-- Caixa de envio de cada kit, editável no painel /admin. Sem linha = medidas provisórias do código.
create table if not exists public.pa_kit_packages (
  kit smallint primary key check (kit in (1, 2, 3)),
  height_cm numeric(6,1) not null check (height_cm > 0),
  width_cm numeric(6,1) not null check (width_cm > 0),
  length_cm numeric(6,1) not null check (length_cm > 0),
  weight_kg numeric(6,3) not null check (weight_kg > 0),
  updated_at timestamptz not null default now()
);
comment on table public.pa_kit_packages is 'Caixa de envio de cada kit (PenseiAzul). Editável em /admin. Sem linha = medidas provisórias do código.';
alter table public.pa_kit_packages enable row level security;

-- Estoque inicial do Drop 001 (2026-11-29).
insert into public.pa_inventory (sku, available) values ('caderno-001', 250) on conflict (sku) do nothing;
