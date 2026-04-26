create table if not exists public.hotel_prices (
  id bigint generated always as identity primary key,
  city text not null,
  check_in date not null,
  check_out date not null,
  hotel_id text not null,
  hotel_name text not null,
  price numeric not null,
  currency text not null default 'USD',
  source text not null,
  fetched_at timestamptz not null default now()
);

create index if not exists hotel_prices_lookup_idx
on public.hotel_prices (city, check_in, check_out, hotel_id, fetched_at desc);
