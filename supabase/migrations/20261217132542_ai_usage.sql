-- The free AI quota is shared by the whole app, so requests are counted per player and in total.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  requests int not null default 1,
  primary key (user_id, day)
);

-- Nobody reaches the table directly: only the function below touches it.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Takes one request from today's quota. 'player' and 'app' name the limit that was reached.
create function public.claim_ai_request() returns text
language plpgsql security definer set search_path = ''
as $$
declare
  player constant uuid := (select auth.uid());
  today constant date := (now() at time zone 'utc')::date;
begin
  if player is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- One at a time, so simultaneous requests cannot slip past the total.
  perform pg_advisory_xact_lock(hashtext('claim_ai_request'));
  delete from public.ai_usage where day < today;
  if (select requests >= 10 from public.ai_usage where user_id = player and day = today) then
    return 'player';
  end if;
  if (select coalesce(sum(requests), 0) >= 90 from public.ai_usage where day = today) then
    return 'app';
  end if;
  insert into public.ai_usage (user_id, day) values (player, today)
  on conflict (user_id, day) do update set requests = public.ai_usage.requests + 1;
  return 'ok';
end
$$;
revoke all on function public.claim_ai_request() from public, anon;
grant execute on function public.claim_ai_request() to authenticated;
