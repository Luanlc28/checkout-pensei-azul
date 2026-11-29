-- Pedidos da loja Pensei Azul. Prefixo pa_ para não misturar com outras tabelas do projeto.
create table if not exists public.pa_orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'pending_payment', 'paid', 'cancelled', 'refunded')),

  customer_name text not null,
  customer_email text not null,
  customer_cpf text not null,
  customer_phone text not null,
  address jsonb not null,
  items jsonb not null,

  subtotal_cents integer not null check (subtotal_cents >= 0),
  shipping_cents integer not null check (shipping_cents >= 0),
  total_cents integer not null check (total_cents > 0),
  shipping_service_id integer not null,
  shipping_service_name text not null,
  shipping_days integer,
  package jsonb not null,

  mp_payment_id text,
  mp_status text,
  mp_status_detail text,
  payment_method text,

  label_status text not null default 'none' check (label_status in ('none', 'processing', 'ready', 'error')),
  label_paid boolean not null default false,
  me_order_id text,
  label_url text,
  tracking_code text,
  label_error text
);

comment on table public.pa_orders is 'Pedidos da loja Pensei Azul (checkout). Acesso só pelo servidor (service role).';

create index if not exists pa_orders_created_at_idx on public.pa_orders (created_at desc);
create index if not exists pa_orders_mp_payment_id_idx on public.pa_orders (mp_payment_id);

-- RLS ligado e sem políticas: anon/authenticated não leem nem escrevem. Só o servidor (service role).
alter table public.pa_orders enable row level security;

create or replace function public.pa_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists pa_orders_updated_at on public.pa_orders;
create trigger pa_orders_updated_at
  before update on public.pa_orders
  for each row execute function public.pa_set_updated_at();
