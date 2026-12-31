-- After 20261229000200. Replace the public signature so a legacy
-- overload cannot bypass revision checks. No data backfill.
begin;
set local lock_timeout='5s';

create or replace function public.guard_draft_revision()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  owner_id uuid := case when tg_op='DELETE' then old.user_id else new.user_id end;
  field text;
  raw text;
  value text;
begin
  -- UPDATE/DELETE may already hold a tuple lock. Never wait on a
  -- concurrent completer here: it may need that tuple to clear the draft.
  if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0)) then
    raise sqlstate 'PT409' using message='Concurrent onboarding write';
  end if;
  if tg_op='DELETE' then return old; end if;

  -- Fires after onboarding_drafts_set_updated_at. Even successive writes
  -- within one transaction must change the optimistic revision.
  if tg_op='UPDATE' then
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  else
    new.updated_at := clock_timestamp();
  end if;

  for field, raw in select * from jsonb_each_text(new.answers) loop
    value := btrim(raw, E' \t\r\n');
    if field = 'draft_display_name' and length(value)>80 then
      raise check_violation using message='Invalid draft name';
    end if;
    if field not in ('draft_age_or_dob','draft_height_cm','draft_weight_kg') then continue; end if;
    if jsonb_typeof(new.answers->field) is distinct from 'string' then
      raise check_violation using message='Expected draft text';
    end if;
    if value='' then continue; end if;
    if field='draft_age_or_dob' then
      if value ~ '^[0-9]{1,3}$' then
        if value::int between 10 and 120 then continue; end if;
      elsif value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        if value::date between date '1900-01-01' and (clock_timestamp() at time zone 'UTC')::date then
          continue;
        end if;
      end if;
    elsif value ~ '^[0-9]{1,3}([.][0-9]{1,2})?$' then
      if (field='draft_height_cm' and value::numeric between 90 and 240)
        or (field='draft_weight_kg' and value::numeric between 25 and 250) then continue; end if;
    end if;
    raise check_violation using message='Invalid draft measurement or birth date';
  end loop;
  return new;
exception when data_exception then
  raise check_violation using message='Invalid draft metadata';
end $$;

revoke all on function public.guard_draft_revision() from public, anon, authenticated;
-- Alphabetically before prevent_completed_draft, after the timestamp trigger.
create trigger onboarding_revision_guard before insert or update or delete
  on public.onboarding_drafts for each row execute function public.guard_draft_revision();

drop function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text
);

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
  p_usual_flow text default null,
  p_expected_updated_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
set "TimeZone" = 'UTC'
as $$
declare
  owner_id uuid := auth.uid();
  revision timestamptz;
begin
  if owner_id is null then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text, 0));
  -- The internal function checks the replay key and request hash.
  -- Successful retries no longer have a draft to compare.
  if not exists (select from public.onboarding_submissions where user_id=owner_id) then
    select updated_at into revision from public.onboarding_drafts where user_id=owner_id;
    if revision is distinct from p_expected_updated_at then
      raise sqlstate 'PT409' using message='Stale onboarding revision';
    end if;
  end if;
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
  text, text, jsonb, text[], boolean, text, text, text, date, text, timestamptz
) from public, anon;

grant execute on function public.complete_onboarding(
  text, text, text, date, smallint, numeric, numeric, text, text,
  text, text, jsonb, text[], boolean, text, text, text, date, text, timestamptz
) to authenticated, service_role;

commit;
