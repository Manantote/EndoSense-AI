begin;

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  display_name text check(length(display_name) between 1 and 80)
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
create policy read_own on public.profiles for select to authenticated using (user_id=(select auth.uid()));
grant insert (display_name), delete on public.profiles to authenticated;
create policy add_own on public.profiles for insert to authenticated with check (user_id=(select auth.uid()));
create policy delete_own on public.profiles for delete to authenticated using (user_id=(select auth.uid()));
grant update (display_name) on public.profiles to authenticated;
create policy edit_own on public.profiles for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));



create table public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  version text not null check(length(version) between 1 and 50),
  answers jsonb not null check(jsonb_typeof(answers)='object' and answers <> '{}'::jsonb)
);
alter table public.questionnaires enable row level security;
revoke all on public.questionnaires from public, anon, authenticated;
grant select on public.questionnaires to authenticated;
create policy read_own on public.questionnaires for select to authenticated using (user_id=(select auth.uid()));
grant insert (version,answers), delete on public.questionnaires to authenticated;
create policy add_own on public.questionnaires for insert to authenticated with check (user_id=(select auth.uid()));
create policy delete_own on public.questionnaires for delete to authenticated using (user_id=(select auth.uid()));


create index questionnaires_history on public.questionnaires(user_id,created_at desc);

create table public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  log_date date not null,
  pelvic_pain smallint not null check(pelvic_pain between 0 and 10),
  bleeding text check(bleeding in ('none','spotting','light','moderate','heavy')),
  fatigue smallint check(fatigue between 0 and 10),
  period_started boolean,
  unique(user_id,log_date)
);
alter table public.daily_logs enable row level security;
revoke all on public.daily_logs from public, anon, authenticated;
grant select on public.daily_logs to authenticated;
create policy read_own on public.daily_logs for select to authenticated using (user_id=(select auth.uid()));
grant insert (log_date,pelvic_pain,bleeding,fatigue,period_started), delete on public.daily_logs to authenticated;
create policy add_own on public.daily_logs for insert to authenticated with check (user_id=(select auth.uid()));
create policy delete_own on public.daily_logs for delete to authenticated using (user_id=(select auth.uid()));
grant update (log_date,pelvic_pain,bleeding,fatigue,period_started) on public.daily_logs to authenticated;
create policy edit_own on public.daily_logs for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));



create table public.wearable_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  log_date date not null,
  provider text not null check(length(provider) between 1 and 50),
  steps integer check(steps>=0),
  sleep_minutes integer check(sleep_minutes between 0 and 1440),
  resting_hr_bpm integer check(resting_hr_bpm>0),
  check(num_nonnulls(steps,sleep_minutes,resting_hr_bpm)>0),
  unique(user_id,log_date,provider)
);
alter table public.wearable_daily enable row level security;
revoke all on public.wearable_daily from public, anon, authenticated;
grant select on public.wearable_daily to authenticated;
create policy read_own on public.wearable_daily for select to authenticated using (user_id=(select auth.uid()));


grant select,insert,update,delete on public.wearable_daily to service_role;


create table public.screening_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  model_version text not null check(length(model_version)>0),
  window_start date not null,
  window_end date not null check(window_end>=window_start),
  score numeric not null check(score between 0 and 1),
  explanation jsonb not null check(jsonb_typeof(explanation)='object')
);
alter table public.screening_results enable row level security;
revoke all on public.screening_results from public, anon, authenticated;
grant select on public.screening_results to authenticated;
create policy read_own on public.screening_results for select to authenticated using (user_id=(select auth.uid()));


grant select,insert,update,delete on public.screening_results to service_role;
create index screening_results_history on public.screening_results(user_id,created_at desc);
commit;
