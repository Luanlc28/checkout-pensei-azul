-- Edição Fundador: os 50 primeiros pagamentos aprovados recebem o número #1 a #50
-- e o caderno com a assinatura do cliente na capa.
alter table public.pa_orders
  add column if not exists signature_path text check (signature_path is null or length(signature_path) <= 40000),
  add column if not exists founder_number smallint unique check (founder_number between 1 and 50);

-- Dá o próximo número de fundador a um pedido pago. Trava para dois pagamentos simultâneos
-- nunca receberem o mesmo número. Idempotente: chamar de novo devolve o mesmo número.
create or replace function public.pa_assign_founder(p_order uuid)
returns smallint
language plpgsql
set search_path = ''
as $$
declare
  current_number smallint;
  taken integer;
begin
  perform pg_advisory_xact_lock(424242);
  select founder_number into current_number from public.pa_orders where id = p_order and status = 'paid';
  if not found then
    return null;
  end if;
  if current_number is not null then
    return current_number;
  end if;
  select count(*) into taken from public.pa_orders where founder_number is not null;
  if taken >= 50 then
    return null;
  end if;
  update public.pa_orders set founder_number = taken + 1 where id = p_order;
  return taken + 1;
end;
$$;

revoke all on function public.pa_assign_founder(uuid) from public, anon, authenticated;
grant execute on function public.pa_assign_founder(uuid) to service_role;
