-- Bank / institution an account belongs to (optional), used by the "Банки" section.
alter table public.accounts
  add column if not exists institution text check (institution is null or char_length(institution) between 1 and 60);

create index if not exists accounts_user_institution_idx on public.accounts (user_id, institution);
