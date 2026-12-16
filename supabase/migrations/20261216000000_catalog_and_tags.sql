-- Your own structure: categories, place types (bank, broker, crypto exchange, cash...),
-- places (Сбербанк, Т-Инвестиции, Binance, сейф дома...) and tags on accounts.
--
-- accounts.institution is the place an account is kept in (its name).
-- accounts.tags holds free-form labels such as "подушка" or "на квартиру".
-- user_settings.catalog keeps the user's own lists:
--   { "categories": [{ "name", "kind", "icon", "color" }],
--     "placeTypes": [{ "name", "icon", "color" }],
--     "places":     [{ "name", "type" }] }

alter table public.accounts
  add column if not exists institution text check (institution is null or char_length(institution) between 1 and 60);

alter table public.accounts
  add column if not exists tags text[] not null default '{}'
  check (cardinality(tags) <= 20);

create index if not exists accounts_user_institution_idx on public.accounts (user_id, institution);
create index if not exists accounts_tags_idx on public.accounts using gin (tags);

alter table public.user_settings
  add column if not exists catalog jsonb not null default '{}'::jsonb
  check (jsonb_typeof(catalog) = 'object');

-- Tell the Data API about the new columns right away.
notify pgrst, 'reload schema';
