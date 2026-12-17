-- One save per player. `revision` lets a device notice that another one saved first.
create table public.saves (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  version int not null,
  revision bigint not null default 1,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 2000000),
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update, delete on public.saves to authenticated;

create policy "players read their own save" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "players create their own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "players update their own save" on public.saves
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "players delete their own save" on public.saves
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Lets players erase their account. The save goes with it, through the cascade.
create function public.delete_account() returns void
language sql security definer set search_path = ''
as $$ delete from auth.users where id = (select auth.uid()) $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
