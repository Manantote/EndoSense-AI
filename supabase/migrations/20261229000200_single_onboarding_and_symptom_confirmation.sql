-- =============================================================================
-- EndoSense AI — Single Initial Onboarding Invariant & Explicit Symptom State
-- Migration ID : 20261229000200_single_onboarding_and_symptom_confirmation.sql
-- Prerequisite : 20261229000100_task7_patient_safeguards_and_calendar.sql
-- Safety       : Purely additive & transactional. Zero deletes, zero backfills.
--                DO NOT run unreviewed on shared/hosted Supabase.
-- =============================================================================

begin;
set local lock_timeout = '5s';

-- -----------------------------------------------------------------------------
-- 1. Precondition check: abort safely if duplicate initial records already exist
--    (report aggregate counts only; never delete or merge patient records).
-- -----------------------------------------------------------------------------
do $$
declare
  v_dup_q integer;
  v_dup_s integer;
begin
  select count(*) into v_dup_q
  from (
    select user_id from public.questionnaires
    where kind = 'basic_onboarding'
    group by user_id
    having count(*) > 1
  ) d;

  select count(*) into v_dup_s
  from (
    select user_id from public.onboarding_submissions
    group by user_id
    having count(*) > 1
  ) d;

  if v_dup_q > 0 or v_dup_s > 0 then
    raise exception
      'Migration aborted: duplicate initial onboarding records found (questionnaires=%, submissions=%). Reconcile manually before applying.',
      v_dup_q, v_dup_s;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 2. Database-level single initial onboarding uniqueness & FK covering index
--    (Future questionnaire kinds such as historical_assessment stay unrestricted.)
-- -----------------------------------------------------------------------------
create unique index if not exists questionnaires_single_basic_onboarding_uidx
  on public.questionnaires (user_id)
  where kind = 'basic_onboarding';

create unique index if not exists onboarding_submissions_single_user_uidx
  on public.onboarding_submissions (user_id);

create index if not exists onboarding_submissions_questionnaire_id_idx
  on public.onboarding_submissions (questionnaire_id);

-- -----------------------------------------------------------------------------
-- 3. Prevent stale onboarding drafts from being inserted or updated after
--    initial onboarding has already been completed.
-- -----------------------------------------------------------------------------
create or replace function public.prevent_draft_after_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.profiles p
    where p.user_id = new.user_id
      and p.onboarding_status = 'completed'
  ) then
    raise exception 'Initial onboarding is already completed for this account'
      using errcode = '23505';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_draft_after_completion() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_trigger t
    join pg_catalog.pg_class c on c.oid = t.tgrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'onboarding_drafts' and t.tgname = 'prevent_completed_draft'
  ) then
    create trigger prevent_completed_draft
      before insert or update on public.onboarding_drafts
      for each row execute function public.prevent_draft_after_completion();
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Strengthen complete_onboarding_v2_internal to lock strictly per user_id
--    and enforce single initial completion even across DIFFERENT idempotency keys.
-- -----------------------------------------------------------------------------
create or replace function public.complete_onboarding_v2_internal(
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
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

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

  -- Strictly serialize ALL completion attempts for this user across tabs/workers/keys
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  select *
  into v_existing
  from public.onboarding_submissions
  where user_id = v_user_id
  limit 1;

  if found then
    if v_existing.idempotency_key <> p_idempotency_key then
      raise exception 'Initial onboarding has already been completed for this account'
        using errcode = '23505';
    end if;
    if v_existing.request_hash <> p_request_hash then
      raise exception 'Idempotency key already used with a different onboarding payload'
        using errcode = '23505';
    end if;
    return v_existing.response_payload || pg_catalog.jsonb_build_object('replayed', true);
  end if;

  if exists (
    select 1 from public.profiles
    where user_id = v_user_id and onboarding_status = 'completed'
  ) then
    raise exception 'Initial onboarding has already been completed for this account'
      using errcode = '23505';
  end if;

  insert into public.profiles (
    user_id, display_name, date_of_birth, age_years, height_cm, weight_kg,
    timezone, goal_preference, onboarding_status, onboarding_step,
    onboarding_version, onboarding_completed_at
  )
  values (
    v_user_id, nullif(pg_catalog.btrim(p_display_name), ''), p_date_of_birth,
    p_age_years, p_height_cm, p_weight_kg, nullif(pg_catalog.btrim(p_timezone), ''),
    p_goal_preference, 'completed', 'complete', p_questionnaire_version, v_completed_at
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

  insert into public.questionnaires (
    user_id, kind, version, schema_version, answers,
    skipped_question_ids, submitted_at, idempotency_key
  )
  values (
    v_user_id, 'basic_onboarding', p_questionnaire_version, p_schema_version,
    p_answers, coalesce(p_skipped_question_ids, '{}'::text[]),
    v_completed_at, p_idempotency_key
  )
  returning id into v_questionnaire_id;

  insert into public.consent_records (
    user_id, purpose, decision, policy_version,
    captured_at, capture_source, idempotency_key
  )
  values (
    v_user_id, 'terms_privacy', 'granted', p_terms_policy_version,
    v_completed_at, 'onboarding', p_idempotency_key
  );

  if p_research_consent_decision is not null then
    insert into public.consent_records (
      user_id, purpose, decision, policy_version,
      captured_at, capture_source, idempotency_key
    )
    values (
      v_user_id, 'research', p_research_consent_decision, p_research_policy_version,
      v_completed_at, 'onboarding', p_idempotency_key
    );
  end if;

  if p_last_period_start_date is not null then
    v_normalized_flow := case
      when p_usual_flow in ('spotting', 'light', 'moderate', 'heavy') then p_usual_flow
      else null
    end;

    insert into public.menstrual_cycles (user_id, start_date, flow, source)
    values (v_user_id, p_last_period_start_date, v_normalized_flow, 'onboarding')
    on conflict (user_id, start_date) do nothing
    returning id into v_cycle_id;
  end if;

  delete from public.onboarding_drafts where user_id = v_user_id;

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
    user_id, idempotency_key, request_hash, questionnaire_id, status, response_payload
  )
  values (
    v_user_id, p_idempotency_key, p_request_hash, v_questionnaire_id, 'completed', v_response
  );

  return v_response;
end;
$$;

revoke all on function public.complete_onboarding_v2_internal(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) from public, anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Explicit symptom confirmation flag on public.daily_logs (zero backfill)
--    Distinguishes:
--      - symptoms IS NULL                           -> Not recorded / skipped
--      - symptoms = '{}' AND symptoms_confirmed = true  -> No symptoms reported
--      - symptoms = '{}' AND symptoms_confirmed IS NULL -> Legacy ambiguous
--      - cardinality(symptoms) > 0                  -> Selected symptoms
-- -----------------------------------------------------------------------------
alter table public.daily_logs
  add column if not exists symptoms_confirmed boolean null;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conname = 'daily_logs_symptoms_confirmed_valid'
      and conrelid = 'public.daily_logs'::regclass
  ) then
    alter table public.daily_logs
      add constraint daily_logs_symptoms_confirmed_valid
      check (symptoms_confirmed is null or (symptoms_confirmed = true and symptoms is not null));
  end if;
end $$;

grant insert (symptoms_confirmed) on public.daily_logs to authenticated;
grant update (symptoms_confirmed) on public.daily_logs to authenticated;

commit;
