create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'staff',
  created_at timestamptz not null default now()
);

alter table public.user_roles
  add column if not exists role text not null default 'staff';

create unique index if not exists user_roles_user_id_unique_idx
  on public.user_roles (user_id);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text not null check (char_length(trim(category)) between 1 and 80),
  sku text not null,
  stock integer not null default 0 check (stock >= 0),
  price numeric(12, 2) not null check (price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists products_sku_unique_idx
  on public.products (upper(sku));

create table if not exists public.stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  quantity_change integer not null check (quantity_change <> 0),
  stock_after integer not null check (stock_after >= 0),
  reason text not null check (char_length(trim(reason)) between 1 and 200),
  created_at timestamptz not null default now()
);

create index if not exists stock_movements_product_created_idx
  on public.stock_movements (product_id, created_at desc);

alter table public.user_roles enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

create or replace function public.has_shop_role(required_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and (
        role = required_role
        or (required_role = 'staff' and role = 'admin')
      )
  );
$$;

revoke all on function public.has_shop_role(text) from public;
grant execute on function public.has_shop_role(text) to authenticated;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'user_roles'
  loop
    execute format(
      'drop policy if exists %I on public.user_roles',
      existing_policy.policyname
    );
  end loop;
end
$$;

drop policy if exists user_roles_read_self on public.user_roles;
create policy user_roles_read_self
  on public.user_roles for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists products_read_shop on public.products;
create policy products_read_shop
  on public.products for select
  to authenticated
  using (public.has_shop_role('staff'));

drop policy if exists stock_movements_read_shop on public.stock_movements;
create policy stock_movements_read_shop
  on public.stock_movements for select
  to authenticated
  using (public.has_shop_role('staff'));

grant select on public.user_roles to authenticated;
grant select on public.products to authenticated;
grant select on public.stock_movements to authenticated;

create or replace function public.create_product(
  p_name text,
  p_category text,
  p_sku text,
  p_price numeric,
  p_opening_stock integer
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_product public.products;
begin
  if not public.has_shop_role('admin') then
    raise exception 'Administrator access required';
  end if;
  if p_name is null or char_length(trim(p_name)) not between 1 and 120 then
    raise exception 'Product name must be between 1 and 120 characters';
  end if;
  if p_category is null or char_length(trim(p_category)) not between 1 and 80 then
    raise exception 'Category must be between 1 and 80 characters';
  end if;
  if p_sku is null or char_length(trim(p_sku)) not between 1 and 48 then
    raise exception 'SKU must be between 1 and 48 characters';
  end if;
  if p_price is null or p_price < 0 or p_price > 9999999999.99 then
    raise exception 'Price is outside the supported range';
  end if;
  if p_opening_stock is null or p_opening_stock < 0 then
    raise exception 'Opening stock must be zero or more';
  end if;

  insert into public.products (name, category, sku, stock, price)
  values (trim(p_name), trim(p_category), upper(trim(p_sku)), p_opening_stock, p_price)
  returning * into new_product;

  if p_opening_stock > 0 then
    insert into public.stock_movements (
      product_id, user_id, quantity_change, stock_after, reason
    )
    values (
      new_product.id, (select auth.uid()), p_opening_stock,
      p_opening_stock, 'Opening balance'
    );
  end if;

  return new_product;
end;
$$;

create or replace function public.adjust_product_stock(
  p_product_id uuid,
  p_change integer,
  p_reason text
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_product public.products;
begin
  if not public.has_shop_role('staff') then
    raise exception 'Shop staff access required';
  end if;
  if p_change is null or p_change = 0 then
    raise exception 'Stock change must not be zero';
  end if;
  if p_reason is null or char_length(trim(p_reason)) not between 1 and 200 then
    raise exception 'A reason between 1 and 200 characters is required';
  end if;

  select * into current_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found';
  end if;
  if current_product.stock::bigint + p_change::bigint < 0 then
    raise exception 'Stock cannot be reduced below zero';
  end if;
  if current_product.stock::bigint + p_change::bigint > 2147483647 then
    raise exception 'Stock exceeds the supported range';
  end if;

  update public.products
  set stock = current_product.stock + p_change,
      updated_at = now()
  where id = p_product_id
  returning * into current_product;

  insert into public.stock_movements (
    product_id, user_id, quantity_change, stock_after, reason
  )
  values (
    current_product.id, (select auth.uid()), p_change,
    current_product.stock, trim(p_reason)
  );

  return current_product;
end;
$$;

revoke all on function public.create_product(text, text, text, numeric, integer) from public;
revoke all on function public.adjust_product_stock(uuid, integer, text) from public;
grant execute on function public.create_product(text, text, text, numeric, integer) to authenticated;
grant execute on function public.adjust_product_stock(uuid, integer, text) to authenticated;
