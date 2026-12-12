-- Pedido pode ter de 1 a 10 cadernos (acima de 3 vale o preço do kit 3).
alter table public.pa_orders drop constraint if exists pa_orders_kit_check;
alter table public.pa_orders add constraint pa_orders_kit_check check (kit between 1 and 10);
