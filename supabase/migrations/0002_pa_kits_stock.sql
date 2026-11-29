-- Kits do Drop 001 e controle de estoque de cadernos.
alter table public.pa_orders
  add column if not exists kit smallint check (kit in (1, 2, 3)),
  add column if not exists stock_taken boolean not null default false,
  add column if not exists stock_issue boolean not null default false;

-- Sem linha para o SKU = estoque não controlado. Para controlar:
--   insert into public.pa_inventory (sku, available) values ('caderno-001', 300);
create table if not exists public.pa_inventory (
  sku text primary key,
  available integer not null check (available >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.pa_inventory is 'Estoque da loja Pensei Azul. Acesso só pelo servidor (service role).';
alter table public.pa_inventory enable row level security;

-- Baixa atômica: só desconta se houver quantidade suficiente.
create or replace function public.pa_take_stock(p_sku text, p_qty integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.pa_inventory where sku = p_sku) then
    return true;
  end if;
  update public.pa_inventory
     set available = available - p_qty, updated_at = now()
   where sku = p_sku and available >= p_qty;
  return found;
end;
$$;

revoke all on function public.pa_take_stock(text, integer) from public, anon, authenticated;
grant execute on function public.pa_take_stock(text, integer) to service_role;
