-- =============================================================================
-- EndoSense AI — Database V2 Additive Migration
-- Migration ID : 20261221000100_endosense_v2.sql
-- Prerequisite : 20261215000100_endosense.sql already applied (profiles,
--                questionnaires, daily_logs, wearable_daily, screening_results)
-- Safety       : Purely additive & transactional. NO DROP TABLE, NO TRUNCATE,
--                NO destructive DELETE, preserves all existing rows.
--                DO NOT run on shared Supabase without team review & approval.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 0. Precondition checks (fail loudly if baseline schema is missing)
-- -----------------------------------------------------------------------------
do $$
declare
  v_missing text[];
begin
  select array_agg(tbl order by tbl)
  into v_missing
  from unnest(array[
    'profiles',
    'questionnaires',
    'daily_logs',
    'wearable_daily',
    'screening_results'
  ]) as tbl
  where not exists (
    select 1
    from information_schema.tables t
    where t.table_schema = 'public'
      and t.table_name = tbl
  );

  if v_missing is not null then
    raise exception
      'EndoSense V2 migration aborted: missing baseline table(s) in public schema: %',
      array_to_string(v_missing, ', ');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 1. Shared trigger helper: maintain updated_at timestamp
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon;
grant execute on function public.set_updated_at() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. Extend public.profiles (patient profile, onboarding state, goal pref)
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column updated_at timestamptz not null default now(),
  add column date_of_birth date null,
  add column age_years smallint null,
  add column height_cm numeric(5,2) null,
  add column weight_kg numeric(5,2) null,
  add column timezone text null,
  add column onboarding_status text not null default 'not_started',
  add column onboarding_step text null,
  add column onboarding_version text not null default 'v1',
  add column onboarding_completed_at timestamptz null,
  add column goal_preference text null;

alter table public.profiles
  add constraint profiles_dob_valid
    check (date_of_birth is null or (date_of_birth >= date '1900-01-01' and date_of_birth <= current_date)),
  add constraint profiles_age_years_valid
    check (age_years is null or (age_years between 10 and 120)),
  add constraint profiles_age_source_exclusive
    check (num_nonnulls(date_of_birth, age_years) <= 1),
  add constraint profiles_height_cm_valid
    check (height_cm is null or (height_cm between 90 and 240)),
  add constraint profiles_weight_kg_valid
    check (weight_kg is null or (weight_kg between 25 and 250)),
  add constraint profiles_timezone_valid
    check (timezone is null or (length(timezone) between 1 and 80)),
  add constraint profiles_onboarding_status_valid
    check (onboarding_status in ('not_started', 'in_progress', 'completed')),
  add constraint profiles_onboarding_step_valid
    check (onboarding_step is null or onboarding_step in (
      'welcome', 'about', 'consent', 'basic', 'menstrual',
      'health', 'goals', 'review', 'complete'
    )),
  add constraint profiles_onboarding_version_valid
    check (length(onboarding_version) between 1 and 50),
  add constraint profiles_onboarding_completion_consistent
    check ((onboarding_status = 'completed') = (onboarding_completed_at is not null)),
  add constraint profiles_goal_preference_valid
    check (goal_preference is null or goal_preference in ('tracking', 'assessment', 'both'));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Least-privilege refresh: authenticated users cannot mutate onboarding_status,
-- onboarding_completed_at, onboarding_version, user_id, created_at, or updated_at.
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant insert (
  display_name, date_of_birth, age_years, height_cm, weight_kg,
  timezone, goal_preference, onboarding_step
) on public.profiles to authenticated;
grant update (
  display_name, date_of_birth, age_years, height_cm, weight_kg,
  timezone, goal_preference, onboarding_step
) on public.profiles to authenticated;
grant delete on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

-- -----------------------------------------------------------------------------
-- 3. Extend public.questionnaires (versioned, typed, immutable history)
-- -----------------------------------------------------------------------------
alter table public.questionnaires
  add column kind text not null default 'basic_onboarding',
  add column schema_version text not null default 'v1',
  add column period_start date null,
  add column period_end date null,
  add column submitted_at timestamptz not null default now(),
  add column skipped_question_ids text[] not null default '{}',
  add column idempotency_key text null;

-- Preserve historical version strings as schema_version for pre-existing rows
update public.questionnaires
set schema_version = version,
    submitted_at = created_at
where version is not null;

alter table public.questionnaires
  add constraint questionnaires_kind_valid
    check (kind in ('basic_onboarding', 'daily_checkin', 'historical_assessment')),
  add constraint questionnaires_schema_version_valid
    check (length(schema_version) between 1 and 50),
  add constraint questionnaires_period_valid
    check (period_end is null or (period_start is not null and period_end >= period_start)),
  add constraint questionnaires_idempotency_key_valid
    check (idempotency_key is null or (length(idempotency_key) between 1 and 128));

create unique index questionnaires_user_idempotency_uidx
  on public.questionnaires (user_id, idempotency_key)
  where idempotency_key is not null;

create index questionnaires_user_kind_created_idx
  on public.questionnaires (user_id, kind, created_at desc);

-- Preserve immutable questionnaire history: revoke direct DELETE from clients
-- (account deletion still cascades from auth.users).
drop policy if exists delete_own on public.questionnaires;
revoke all on public.questionnaires from public, anon, authenticated;
grant select on public.questionnaires to authenticated;
grant insert (
  kind, version, schema_version, period_start, period_end,
  answers, skipped_question_ids, idempotency_key
) on public.questionnaires to authenticated;
grant select, insert, update, delete on public.questionnaires to service_role;

-- -----------------------------------------------------------------------------
-- 4. Extend public.daily_logs (nullable pain, canonical fatigue, symptoms)
-- -----------------------------------------------------------------------------
alter table public.daily_logs
  alter column pelvic_pain drop not null,
  add column fatigue_level text null,
  add column symptoms text[] null,
  add column daily_impact text null,
  add column medication_taken text null,
  add column updated_at timestamptz not null default now();

alter table public.daily_logs
  add constraint daily_logs_fatigue_level_valid
    check (fatigue_level is null or fatigue_level in ('none', 'mild', 'moderate', 'severe')),
  add constraint daily_logs_symptoms_valid
    check (
      symptoms is null
      or symptoms <@ array[
        'cramps',
        'back_pain',
        'bloating',
        'painful_bowel_movements',
        'painful_urination',
        'nausea'
      ]::text[]
    ),
  add constraint daily_logs_daily_impact_valid
    check (daily_impact is null or daily_impact in ('none', 'a_little', 'some', 'a_lot')),
  add constraint daily_logs_medication_taken_valid
    check (medication_taken is null or medication_taken in ('yes', 'no', 'prefer_not_to_answer'));

create index daily_logs_user_date_desc_idx
  on public.daily_logs (user_id, log_date desc);

create trigger daily_logs_set_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

revoke all on public.daily_logs from public, anon, authenticated;
grant select on public.daily_logs to authenticated;
grant insert (
  log_date, pelvic_pain, bleeding, fatigue, fatigue_level,
  period_started, symptoms, daily_impact, medication_taken
) on public.daily_logs to authenticated;
grant update (
  log_date, pelvic_pain, bleeding, fatigue, fatigue_level,
  period_started, symptoms, daily_impact, medication_taken
) on public.daily_logs to authenticated;
grant delete on public.daily_logs to authenticated;
grant select, insert, update, delete on public.daily_logs to service_role;

-- -----------------------------------------------------------------------------
-- 5. Extend public.wearable_daily (provenance metadata; service-role writes)
-- -----------------------------------------------------------------------------
alter table public.wearable_daily
  add column source_record_id text null,
  add column imported_at timestamptz not null default now();

alter table public.wearable_daily
  add constraint wearable_daily_source_record_id_valid
    check (source_record_id is null or (length(source_record_id) between 1 and 128));

-- -----------------------------------------------------------------------------
-- 6. Extend public.screening_results (nullable score; descriptive safeguards)
-- -----------------------------------------------------------------------------
alter table public.screening_results
  alter column score drop not null,
  add column assessment_type text not null default 'research_classifier',
  add column status text not null default 'recorded',
  add column result_summary jsonb not null default '{}'::jsonb,
  add column is_research_demo boolean not null default true,
  add column dataset_version text null,
  add column feature_schema_version text not null default 'v1';

alter table public.screening_results
  add constraint screening_results_assessment_type_valid
    check (assessment_type in (
      'statistical_summary',
      'descriptive_symptom_summary',
      'research_classifier'
    )),
  add constraint screening_results_status_valid
    check (status in ('recorded', 'experimental', 'superseded', 'withdrawn')),
  add constraint screening_results_summary_object
    check (jsonb_typeof(result_summary) = 'object'),
  add constraint screening_results_feature_schema_version_valid
    check (length(feature_schema_version) between 1 and 50);

-- -----------------------------------------------------------------------------
-- 7. New table: public.onboarding_drafts (replaces browser sessionStorage)
-- -----------------------------------------------------------------------------
create table public.onboarding_drafts (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  current_step text not null default 'consent'
    check (current_step in (
      'welcome', 'about', 'consent', 'basic', 'menstrual',
      'health', 'goals', 'review'
    )),
  questionnaire_version text not null default 'v1'
    check (length(questionnaire_version) between 1 and 50),
  schema_version text not null default 'v1'
    check (length(schema_version) between 1 and 50),
  answers jsonb not null default '{}'::jsonb
    check (jsonb_typeof(answers) = 'object'),
  skipped_question_ids text[] not null default '{}',
  goal_preference text null
    check (goal_preference is null or goal_preference in ('tracking', 'assessment', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger onboarding_drafts_set_updated_at
  before update on public.onboarding_drafts
  for each row execute function public.set_updated_at();

alter table public.onboarding_drafts enable row level security;
revoke all on public.onboarding_drafts from public, anon, authenticated;
grant select on public.onboarding_drafts to authenticated;
grant insert (
  current_step, questionnaire_version, schema_version,
  answers, skipped_question_ids, goal_preference
) on public.onboarding_drafts to authenticated;
grant update (
  current_step, questionnaire_version, schema_version,
  answers, skipped_question_ids, goal_preference
) on public.onboarding_drafts to authenticated;
grant delete on public.onboarding_drafts to authenticated;
grant select, insert, update, delete on public.onboarding_drafts to service_role;

create policy read_own on public.onboarding_drafts
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_own on public.onboarding_drafts
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy edit_own on public.onboarding_drafts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy delete_own on public.onboarding_drafts
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 8. New table: public.consent_records (append-only consent & withdrawal audit)
-- -----------------------------------------------------------------------------
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purpose text not null
    check (purpose in ('terms_privacy', 'research', 'doctor_report_sharing')),
  decision text not null
    check (decision in ('granted', 'declined', 'withdrawn')),
  policy_version text not null
    check (length(policy_version) between 1 and 50),
  captured_at timestamptz not null default now(),
  capture_source text not null default 'api'
    check (capture_source in ('onboarding', 'settings', 'report_share', 'api')),
  idempotency_key text null
    check (idempotency_key is null or (length(idempotency_key) between 1 and 128))
);

create unique index consent_records_user_idempotency_uidx
  on public.consent_records (user_id, purpose, idempotency_key)
  where idempotency_key is not null;

create index consent_records_user_purpose_time_idx
  on public.consent_records (user_id, purpose, captured_at desc);

alter table public.consent_records enable row level security;
revoke all on public.consent_records from public, anon, authenticated;
-- Strictly append-only for authenticated users: NO UPDATE, NO DELETE!
grant select on public.consent_records to authenticated;
grant insert (
  purpose, decision, policy_version, capture_source, idempotency_key
) on public.consent_records to authenticated;
grant select, insert on public.consent_records to service_role;

create policy read_own on public.consent_records
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_own on public.consent_records
  for insert to authenticated
  with check (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 9. New table: public.menstrual_cycles (historical reported cycle events)
-- -----------------------------------------------------------------------------
create table public.menstrual_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  start_date date not null
    check (start_date >= date '1900-01-01'),
  end_date date null
    check (end_date is null or end_date >= start_date),
  flow text null
    check (flow is null or flow in ('spotting', 'light', 'moderate', 'heavy')),
  source text not null default 'patient_reported'
    check (source in ('patient_reported', 'onboarding', 'imported')),
  notes text null
    check (notes is null or length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, start_date)
);

create index menstrual_cycles_user_start_desc_idx
  on public.menstrual_cycles (user_id, start_date desc);

create trigger menstrual_cycles_set_updated_at
  before update on public.menstrual_cycles
  for each row execute function public.set_updated_at();

alter table public.menstrual_cycles enable row level security;
revoke all on public.menstrual_cycles from public, anon, authenticated;
grant select on public.menstrual_cycles to authenticated;
grant insert (start_date, end_date, flow, source, notes)
  on public.menstrual_cycles to authenticated;
grant update (start_date, end_date, flow, source, notes)
  on public.menstrual_cycles to authenticated;
grant delete on public.menstrual_cycles to authenticated;
grant select, insert, update, delete on public.menstrual_cycles to service_role;

create policy read_own on public.menstrual_cycles
  for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_own on public.menstrual_cycles
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy edit_own on public.menstrual_cycles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy delete_own on public.menstrual_cycles
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 10. New table: public.onboarding_submissions (idempotency ledger)
-- -----------------------------------------------------------------------------
create table public.onboarding_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null
    check (length(idempotency_key) between 1 and 128),
  request_hash text not null
    check (length(request_hash) between 16 and 128),
  questionnaire_id uuid not null references public.questionnaires(id) on delete restrict,
  status text not null default 'completed'
    check (status in ('completed')),
  response_payload jsonb not null
    check (jsonb_typeof(response_payload) = 'object'),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

alter table public.onboarding_submissions enable row level security;
revoke all on public.onboarding_submissions from public, anon, authenticated;
grant select on public.onboarding_submissions to authenticated;
grant select, insert on public.onboarding_submissions to service_role;

create policy read_own on public.onboarding_submissions
  for select to authenticated
  using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 11. Atomic & Idempotent Onboarding Completion RPC
-- -----------------------------------------------------------------------------
-- Justification for SECURITY DEFINER:
--   Authenticated clients must NOT have direct UPDATE privileges on protected
--   system-managed columns (profiles.onboarding_status, onboarding_completed_at,
--   onboarding_version) or INSERT privileges on onboarding_submissions.
--   This function enforces identity via auth.uid(), pins search_path = '',
--   serializes retries per (user_id, idempotency_key) with an advisory xact
--   lock, and commits profile + questionnaire + consents + optional initial
--   cycle + draft cleanup + idempotency ledger in a single atomic transaction.
-- -----------------------------------------------------------------------------
create or replace function public.complete_onboarding(
  p_idempotency_key text,
  p_request_hash text,
  p_display_name text,
  p_date_of_birth date default null,
  p_age_years smallint default null,
  p_height_cm numeric default null,
  p_weight_kg numeric default null,
  p_timezone text default null,
  p_goal_preference text default null,
  p_questionnaire_version text default 'v1',
  p_schema_version text default 'v1',
  p_answers jsonb default '{}'::jsonb,
  p_skipped_question_ids text[] default '{}',
  p_terms_privacy_accepted boolean default false,
  p_terms_policy_version text default 'v1',
  p_research_consent_decision text default null,
  p_research_policy_version text default 'v1',
  p_last_period_start_date date default null,
  p_usual_flow text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_existing public.onboarding_submissions%rowtype;
  v_questionnaire_id uuid;
  v_completed_at timestamptz := pg_catalog.now();
  v_cycle_id uuid;
  v_normalized_flow text;
  v_response jsonb;
begin
  -- 1. Strict authenticated identity check
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  -- 2. Validate required inputs inside the transaction
  if p_idempotency_key is null or pg_catalog.length(pg_catalog.btrim(p_idempotency_key)) = 0 then
    raise exception 'idempotency_key is required'
      using errcode = '22023';
  end if;

  if p_request_hash is null or pg_catalog.length(p_request_hash) < 16 then
    raise exception 'request_hash is required'
      using errcode = '22023';
  end if;

  if not coalesce(p_terms_privacy_accepted, false) then
    raise exception 'Privacy agreement must be accepted before completing onboarding'
      using errcode = '22023';
  end if;

  if p_goal_preference is null or p_goal_preference not in ('tracking', 'assessment', 'both') then
    raise exception 'Valid goal_preference (tracking, assessment, or both) is required'
      using errcode = '22023';
  end if;

  if p_research_consent_decision is not null
     and p_research_consent_decision not in ('granted', 'declined') then
    raise exception 'research_consent_decision must be granted, declined, or null'
      using errcode = '22023';
  end if;

  if p_answers is null or pg_catalog.jsonb_typeof(p_answers) <> 'object' or p_answers = '{}'::jsonb then
    raise exception 'answers must be a non-empty JSON object'
      using errcode = '22023';
  end if;

  if p_date_of_birth is not null and p_age_years is not null then
    raise exception 'Provide either date_of_birth or age_years, not both'
      using errcode = '22023';
  end if;

  if p_usual_flow is not null
     and p_usual_flow not in ('spotting', 'light', 'moderate', 'heavy') then
    raise exception 'Invalid usual_flow value: %', p_usual_flow
      using errcode = '22023';
  end if;

  if p_last_period_start_date is not null
     and p_last_period_start_date > current_date then
    raise exception 'last_period_start_date cannot be in the future'
      using errcode = '22023';
  end if;

  -- 3. Serialize concurrent retries for the same (user, idempotency_key)
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_idempotency_key, 0)
  );

  -- 4. Idempotency check
  select *
  into v_existing
  from public.onboarding_submissions
  where user_id = v_user_id
    and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.request_hash <> p_request_hash then
      raise exception 'Idempotency key already used with a different onboarding payload'
        using errcode = '23505';
    end if;
    return v_existing.response_payload || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  -- 5. Upsert patient profile & mark onboarding completed
  insert into public.profiles (
    user_id,
    display_name,
    date_of_birth,
    age_years,
    height_cm,
    weight_kg,
    timezone,
    goal_preference,
    onboarding_status,
    onboarding_step,
    onboarding_version,
    onboarding_completed_at
  )
  values (
    v_user_id,
    nullif(pg_catalog.btrim(p_display_name), ''),
    p_date_of_birth,
    p_age_years,
    p_height_cm,
    p_weight_kg,
    nullif(pg_catalog.btrim(p_timezone), ''),
    p_goal_preference,
    'completed',
    'complete',
    p_questionnaire_version,
    v_completed_at
  )
  on conflict (user_id) do update set
    display_name = coalesce(excluded.display_name, public.profiles.display_name),
    date_of_birth = excluded.date_of_birth,
    age_years = excluded.age_years,
    height_cm = coalesce(excluded.height_cm, public.profiles.height_cm),
    weight_kg = coalesce(excluded.weight_kg, public.profiles.weight_kg),
    timezone = coalesce(excluded.timezone, public.profiles.timezone),
    goal_preference = excluded.goal_preference,
    onboarding_status = 'completed',
    onboarding_step = 'complete',
    onboarding_version = excluded.onboarding_version,
    onboarding_completed_at = coalesce(public.profiles.onboarding_completed_at, v_completed_at);

  -- 6. Insert immutable basic_onboarding questionnaire submission
  insert into public.questionnaires (
    user_id,
    kind,
    version,
    schema_version,
    answers,
    skipped_question_ids,
    submitted_at,
    idempotency_key
  )
  values (
    v_user_id,
    'basic_onboarding',
    p_questionnaire_version,
    p_schema_version,
    p_answers,
    coalesce(p_skipped_question_ids, '{}'::text[]),
    v_completed_at,
    p_idempotency_key
  )
  returning id into v_questionnaire_id;

  -- 7. Record mandatory privacy/terms acceptance (append-only)
  insert into public.consent_records (
    user_id,
    purpose,
    decision,
    policy_version,
    captured_at,
    capture_source,
    idempotency_key
  )
  values (
    v_user_id,
    'terms_privacy',
    'granted',
    p_terms_policy_version,
    v_completed_at,
    'onboarding',
    p_idempotency_key
  );

  -- 8. Record optional research decision ONLY if explicitly provided
  --    (never auto-opt patients into research)
  if p_research_consent_decision is not null then
    insert into public.consent_records (
      user_id,
      purpose,
      decision,
      policy_version,
      captured_at,
      capture_source,
      idempotency_key
    )
    values (
      v_user_id,
      'research',
      p_research_consent_decision,
      p_research_policy_version,
      v_completed_at,
      'onboarding',
      p_idempotency_key
    );
  end if;

  -- 9. Optionally record explicitly reported last period start date
  if p_last_period_start_date is not null then
    v_normalized_flow := case
      when p_usual_flow in ('spotting', 'light', 'moderate', 'heavy') then p_usual_flow
      else null
    end;

    insert into public.menstrual_cycles (
      user_id,
      start_date,
      flow,
      source
    )
    values (
      v_user_id,
      p_last_period_start_date,
      v_normalized_flow,
      'onboarding'
    )
    on conflict (user_id, start_date) do nothing
    returning id into v_cycle_id;
  end if;

  -- 10. Clear the temporary onboarding draft now that onboarding succeeded
  delete from public.onboarding_drafts
  where user_id = v_user_id;

  -- 11. Build and store idempotency ledger entry
  v_response := pg_catalog.jsonb_build_object(
    'status', 'completed',
    'onboarding_status', 'completed',
    'onboarding_completed_at', v_completed_at,
    'goal_preference', p_goal_preference,
    'questionnaire_id', v_questionnaire_id,
    'initial_cycle_id', v_cycle_id,
    'idempotency_key', p_idempotency_key,
    'replayed', false
  );

  insert into public.onboarding_submissions (
    user_id,
    idempotency_key,
    request_hash,
    questionnaire_id,
    status,
    response_payload
  )
  values (
    v_user_id,
    p_idempotency_key,
    p_request_hash,
    v_questionnaire_id,
    'completed',
    v_response
  );

  return v_response;
end;
$$;

revoke all on function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) from public, anon;

grant execute on function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) to authenticated, service_role;

commit;
