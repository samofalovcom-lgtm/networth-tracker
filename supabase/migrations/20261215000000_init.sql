-- Net worth tracker schema.
-- Every row belongs to one user; row level security makes sure people
-- can only ever read and change their own data.

create extension if not exists pgcrypto;

-- Keeps updated_at current on every update.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Accounts: anything that adds to (asset) or subtracts from (liability) net worth.
create table public.accounts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  kind        text not null check (kind in ('asset', 'liability')),
  category    text not null check (char_length(category) between 1 and 40),
  currency    text not null default 'RUB' check (currency ~ '^[A-Z]{3,5}$'),
  balance     numeric(20, 2) not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index accounts_user_id_idx on public.accounts (user_id);

create trigger accounts_set_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

-- Monthly totals, in the user's base currency at the time of saving.
create table public.snapshots (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month        date not null check (extract(day from month) = 1),
  assets       numeric(20, 2) not null check (assets >= 0),
  liabilities  numeric(20, 2) not null check (liabilities >= 0),
  currency     text not null check (currency ~ '^[A-Z]{3,5}$'),
  is_manual    boolean not null default false,
  updated_at   timestamptz not null default now(),
  primary key (user_id, month)
);

create trigger snapshots_set_updated_at
  before update on public.snapshots
  for each row execute function public.set_updated_at();

-- One row per user: base currency and manual exchange rates
-- (rates = how many units of the base currency one unit of a currency costs).
create table public.user_settings (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  base_currency  text not null default 'RUB' check (base_currency ~ '^[A-Z]{3,5}$'),
  rates          jsonb not null default '{}'::jsonb check (jsonb_typeof(rates) = 'object'),
  updated_at     timestamptz not null default now()
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Row level security: owner-only access on every table.
alter table public.accounts      enable row level security;
alter table public.snapshots     enable row level security;
alter table public.user_settings enable row level security;

create policy "accounts: owner reads"   on public.accounts for select to authenticated using ((select auth.uid()) = user_id);
create policy "accounts: owner inserts" on public.accounts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "accounts: owner updates" on public.accounts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "accounts: owner deletes" on public.accounts for delete to authenticated using ((select auth.uid()) = user_id);

create policy "snapshots: owner reads"   on public.snapshots for select to authenticated using ((select auth.uid()) = user_id);
create policy "snapshots: owner inserts" on public.snapshots for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "snapshots: owner updates" on public.snapshots for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "snapshots: owner deletes" on public.snapshots for delete to authenticated using ((select auth.uid()) = user_id);

create policy "settings: owner reads"   on public.user_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "settings: owner inserts" on public.user_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "settings: owner updates" on public.user_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Newer Supabase projects do not expose new tables to the Data API by default:
-- give signed-in users table access (RLS above still limits them to their own rows).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.accounts      to authenticated;
grant select, insert, update, delete on public.snapshots     to authenticated;
grant select, insert, update        on public.user_settings to authenticated;
