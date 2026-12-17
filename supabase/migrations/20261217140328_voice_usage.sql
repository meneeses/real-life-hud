-- Recordings have their own free quota, counted apart from the requests that organize the text.
alter table public.ai_usage add column recordings int not null default 0;

-- Takes one recording from today's quota: 20 per player and 400 in total. False when it is over.
create function public.claim_voice_request() returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  player constant uuid := (select auth.uid());
  today constant date := (now() at time zone 'utc')::date;
begin
  if player is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- One at a time, so simultaneous recordings cannot slip past the total.
  perform pg_advisory_xact_lock(hashtext('claim_ai_request'));
  delete from public.ai_usage where day < today;
  if (select recordings >= 20 from public.ai_usage where user_id = player and day = today)
    or (select coalesce(sum(recordings), 0) >= 400 from public.ai_usage where day = today) then
    return false;
  end if;
  insert into public.ai_usage (user_id, day, requests, recordings) values (player, today, 0, 1)
  on conflict (user_id, day) do update set recordings = public.ai_usage.recordings + 1;
  return true;
end
$$;
revoke all on function public.claim_voice_request() from public, anon;
grant execute on function public.claim_voice_request() to authenticated;
