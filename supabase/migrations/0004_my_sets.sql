-- マイセット: menus a user builds with their own weight / reps / sets.
-- items: [{ "exercise": "ベンチプレス", "group": "chest", "weight": 40, "reps": 10, "sets": 3 }]
create table if not exists public.my_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists my_sets_user_id_idx on public.my_sets (user_id);

alter table public.my_sets enable row level security;
drop policy if exists "read own my sets" on public.my_sets;
create policy "read own my sets" on public.my_sets
  for select using (auth.uid() = user_id);
drop policy if exists "insert own my sets" on public.my_sets;
create policy "insert own my sets" on public.my_sets
  for insert with check (auth.uid() = user_id);
drop policy if exists "update own my sets" on public.my_sets;
create policy "update own my sets" on public.my_sets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own my sets" on public.my_sets;
create policy "delete own my sets" on public.my_sets
  for delete using (auth.uid() = user_id);

-- 引継ぎコード now also moves マイセット (same function as 0003, one line added).
create or replace function public.redeem_transfer_code(p_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  new_id uuid := auth.uid();
  old_id uuid;
begin
  if new_id is null then raise exception 'not signed in'; end if;
  select user_id into old_id from transfer_codes where code_hash = p_hash;
  if old_id is null then return false; end if;
  if old_id = new_id then return true; end if;
  if exists (select 1 from user_profiles where id = new_id) then
    raise exception 'this device already has data';
  end if;

  update user_profiles       set id = new_id      where id = old_id;
  update workout_records     set user_id = new_id where user_id = old_id;
  update body_weight_records set user_id = new_id where user_id = old_id;
  update condition_checkins  set user_id = new_id where user_id = old_id;
  update my_sets             set user_id = new_id where user_id = old_id;
  if to_regclass('public.sleep_records') is not null then
    execute 'update public.sleep_records set user_id = $1 where user_id = $2' using new_id, old_id;
  end if;

  -- The used code dies; the app issues a fresh one for the new device.
  delete from transfer_codes where user_id = old_id;
  return true;
end;
$$;
revoke all on function public.redeem_transfer_code(text) from public, anon;
grant execute on function public.redeem_transfer_code(text) to authenticated;
