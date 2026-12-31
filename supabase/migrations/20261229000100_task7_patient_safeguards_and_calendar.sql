-- =============================================================================
-- EndoSense AI — Versioned Task 7 Patient Safeguards & Calendar Patch
-- Migration ID : 20261229000100_task7_patient_safeguards_and_calendar.sql
-- Prerequisite : 20261215000100_endosense.sql and 20261221000100_endosense_v2.sql
-- Safety       : Purely additive & idempotent. Safe on BOTH:
--                  (a) a fresh database after V2, and
--                  (b) the existing dev DB where task7_patient_safeguards.sql and
--                      task7_calendar.sql were already applied manually.
--                DO NOT run unreviewed on shared/hosted Supabase.
-- =============================================================================

begin;
set local lock_timeout = '5s';

-- 1. Restrictive policy on screening_results: patients may only read recorded,
--    non-demo, scoreless descriptive or statistical summaries.
do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'screening_results'
      and policyname = 'patient_descriptive_only'
  ) then
    execute $pol$
      create policy patient_descriptive_only on public.screening_results
        as restrictive for select to authenticated
        using (
          user_id = (select auth.uid())
          and status = 'recorded'
          and not is_research_demo
          and assessment_type in ('descriptive_symptom_summary', 'statistical_summary')
          and score is null
        )
    $pol$;
  end if;
end $$;

-- 2. Service-role-only view reflecting CURRENT research participation eligibility.
--    Uses security_invoker = true so RLS is never bypassed.
create or replace view public.current_research_participants
  with (security_invoker = true) as
  with ranked as (
    select user_id, decision, policy_version,
           rank() over (partition by user_id order by captured_at desc) as recency
    from public.consent_records
    where purpose = 'research'
  )
  select user_id
  from ranked
  where recency = 1
  group by user_id
  having count(*) = 1
     and bool_and(decision = 'granted' and policy_version = 'v1');

revoke all on public.current_research_participants from public, anon, authenticated;
grant select on public.current_research_participants to service_role;

-- 3. Trigger validator for basic_onboarding v1 drafts and submissions.
create or replace function public.check_basic_answers_v1() returns trigger
language plpgsql set search_path = '' as $$
declare
  a jsonb := new.answers;
  skips text[] := new.skipped_question_ids;
  draft boolean := tg_table_name = 'onboarding_drafts';
  active_ids text[] := array[
    'menarche_age_years','last_period_start_date','usual_period_duration_category',
    'cycle_regularity','usual_cycle_length_days','usual_flow','has_diagnosed_condition',
    'diagnosed_conditions_detail','taking_medications','medications_detail',
    'family_history_reproductive','reproductive_stage'
  ];
  metadata text[] := array['draft_display_name','draft_age_or_dob','draft_height_cm',
    'draft_weight_kg','draft_terms_privacy_accepted','draft_research_consent_decision'];
  k text;
  v text;
  ok boolean;
begin
  if draft then
    if new.questionnaire_version <> 'v1' then
      raise check_violation using message = 'Unsupported draft version';
    end if;
  elsif new.kind <> 'basic_onboarding' or new.version <> 'v1' then
    raise check_violation using message = 'Unsupported questionnaire';
  end if;
  if new.schema_version <> 'v1' or jsonb_typeof(a) <> 'object'
     or not (skips <@ (active_ids || array['family_history_detail']))
     or cardinality(skips) <> (select count(distinct x) from unnest(skips) x)
     or a ?| skips or (a ? 'onboarding_skipped_all_optional' and
          (a->'onboarding_skipped_all_optional' <> 'true'::jsonb or a ?| active_ids)) then
    raise check_violation using message = 'Invalid answer and skip combination';
  end if;
  for k, v in select * from jsonb_each_text(a) loop
    ok := case
      when k = 'onboarding_skipped_all_optional' then true
      when draft and k = any(metadata) then case
        when k = 'draft_terms_privacy_accepted' then jsonb_typeof(a->k) = 'boolean'
        when k = 'draft_research_consent_decision' then v in ('','declined','granted')
        when k = 'draft_display_name' then jsonb_typeof(a->k) = 'string' and length(trim(v)) <= 80
        else jsonb_typeof(a->k) = 'string' end
      when k = 'menarche_age_years' then jsonb_typeof(a->k) = 'number' and v ~ '^[0-9]+$' and v::numeric between 7 and 25
      when k = 'usual_cycle_length_days' then jsonb_typeof(a->k) = 'number' and v ~ '^[0-9]+$'
        and v::numeric between 15 and 90 and a->>'cycle_regularity' in ('Yes','Sometimes')
      when k = 'last_period_start_date' then v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        and v::date between date '1900-01-01' and (now() at time zone 'Pacific/Kiritimati')::date
      when k = 'usual_flow' then v in ('light','moderate','heavy')
      when k = 'cycle_regularity' then v in ('Yes','No','Sometimes')
      when k = 'usual_period_duration_category' then v in ('1-2 days','3-4 days','5 days','6-7 days','8+ days')
      when k in ('has_diagnosed_condition','family_history_reproductive') then v in ('Yes','No','Prefer not to say')
      when k = 'taking_medications' then v in ('Yes','No')
      when k = 'diagnosed_conditions_detail' then a->>'has_diagnosed_condition' = 'Yes'
        and jsonb_typeof(a->k) = 'string' and length(trim(v)) > 0
      when k = 'medications_detail' then a->>'taking_medications' = 'Yes'
        and jsonb_typeof(a->k) = 'string' and length(trim(v)) > 0
      when k = 'reproductive_stage' then v in ('Regular menstruating','Trying to conceive',
        'Pregnant','Postpartum','Perimenopause / Menopause','Prefer not to say')
      else false end;
    if ok is not true then raise check_violation using message = 'Invalid questionnaire field'; end if;
  end loop;
  return new;
exception when data_exception then
  raise check_violation using message = 'Invalid questionnaire value';
end $$;

revoke all on function public.check_basic_answers_v1() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_trigger t
    join pg_catalog.pg_class c on c.oid = t.tgrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'onboarding_drafts' and t.tgname = 'check_basic_draft'
  ) then
    create trigger check_basic_draft
      before insert or update on public.onboarding_drafts
      for each row execute function public.check_basic_answers_v1();
  end if;

  if not exists (
    select 1 from pg_catalog.pg_trigger t
    join pg_catalog.pg_class c on c.oid = t.tgrelid
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'questionnaires' and t.tgname = 'check_basic_submission'
  ) then
    create trigger check_basic_submission
      before insert on public.questionnaires
      for each row execute function public.check_basic_answers_v1();
  end if;
end $$;

-- 4. Rename V2 completion function to internal if not already renamed, then
--    install the validated + timezone-scoped wrapper.
do $$
begin
  if to_regprocedure(
    'public.complete_onboarding_v2_internal(text,text,text,date,smallint,numeric,numeric,text,text,text,text,jsonb,text[],boolean,text,text,text,date,text)'
  ) is null then
    alter function public.complete_onboarding(
      text, text, text, date, smallint, numeric, numeric, text, text,
      text, text, jsonb, text[], boolean, text, text, text, date, text
    ) rename to complete_onboarding_v2_internal;
  end if;
end $$;

revoke all on function public.complete_onboarding_v2_internal(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) from public, anon, authenticated, service_role;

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
set "TimeZone" = 'UTC'
as $$
begin
  if p_terms_policy_version is distinct from 'v1'
     or p_research_policy_version is distinct from 'v1'
     or p_questionnaire_version is distinct from 'v1'
     or p_schema_version is distinct from 'v1'
     or (p_usual_flow is not null and p_usual_flow not in ('light','moderate','heavy'))
     or (p_answers ? 'usual_flow' and (p_answers->>'usual_flow') is distinct from p_usual_flow)
     or (p_answers ? 'last_period_start_date' and (p_answers->>'last_period_start_date')
          is distinct from to_char(p_last_period_start_date,'YYYY-MM-DD'))
     or ('usual_flow' = any(p_skipped_question_ids) and p_usual_flow is not null)
     or ('last_period_start_date' = any(p_skipped_question_ids) and p_last_period_start_date is not null)
  then
    raise invalid_parameter_value using message = 'Check versions, flow and period date';
  end if;

  if p_timezone is not null and exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_timezone
  ) then
    perform pg_catalog.set_config('TimeZone', p_timezone, true);
  end if;

  return public.complete_onboarding_v2_internal(
    p_idempotency_key, p_request_hash, p_display_name, p_date_of_birth,
    p_age_years, p_height_cm, p_weight_kg, p_timezone, p_goal_preference,
    p_questionnaire_version, p_schema_version, p_answers, p_skipped_question_ids,
    p_terms_privacy_accepted, p_terms_policy_version, p_research_consent_decision,
    p_research_policy_version, p_last_period_start_date, p_usual_flow
  );
end $$;

revoke all on function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) from public, anon;

grant execute on function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
) to authenticated, service_role;

commit;
