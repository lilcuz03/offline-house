-- Discount codes for checkout and the admin page.
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique
    check (code = upper(btrim(code)) and code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (
    value > 0 and (kind <> 'percent' or value <= 100)
  ),
  min_subtotal_cents integer not null default 0
    check (min_subtotal_cents >= 0),
  max_uses integer check (max_uses is null or max_uses > 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists discount_code text,
  add column if not exists discount_cents integer not null default 0
    check (discount_cents >= 0),
  add column if not exists is_test boolean not null default false;

create index if not exists orders_discount_code_idx
  on public.orders (discount_code, payment_status, is_test)
  where discount_code is not null;

alter table public.discount_codes enable row level security;
revoke all on table public.discount_codes from anon, authenticated;
grant all on table public.discount_codes to service_role;
