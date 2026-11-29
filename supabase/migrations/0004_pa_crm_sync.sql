-- Origem do cliente (UTM) e controle do envio ao CRM PenseiAzul (Lovable).
alter table public.pa_orders
  add column if not exists utm_source text,
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists utm_content text,
  add column if not exists crm_synced_status text,
  add column if not exists crm_synced_at timestamptz,
  add column if not exists crm_error text;

-- Momento em que o pedido foi pago (preenchido automaticamente uma única vez).
alter table public.pa_orders add column if not exists paid_at timestamptz;

create or replace function public.pa_set_paid_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' and new.paid_at is null then
    new.paid_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists pa_orders_paid_at on public.pa_orders;
create trigger pa_orders_paid_at
  before update on public.pa_orders
  for each row execute function public.pa_set_paid_at();
