-- =============================================================================
-- EndoSense AI — Single Initial Onboarding, Symptoms Confirmation, Consent &
--                Populated Two-Account RLS Regression Suite
-- Run ONLY on a disposable local test database (never on shared Supabase!).
-- =============================================================================

begin;

-- Seed two disposable fictional users
insert into auth.users (id, email) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'pop-a@example.com'),
  ('bbbbbbbb-2222-4000-8000-000000000002', 'pop-b@example.com')
on conflict (id) do nothing;

do $$
declare
  v_uid_a constant uuid := 'aaaaaaaa-1111-4000-8000-000000000001';
  v_uid_b constant uuid := 'bbbbbbbb-2222-4000-8000-000000000002';
  v_r1 jsonb;
  v_r2 jsonb;
  v_cnt integer;
  v_affected integer;
  v_ok boolean;
  v_tbl text;
begin
  -- ---------------------------------------------------------------------------
  -- 1. Patient A completes initial onboarding atomically
  -- ---------------------------------------------------------------------------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', v_uid_a::text, true);

  insert into public.onboarding_drafts (current_step, answers)
  values ('basic', '{"draft_display_name":"Pop A"}'::jsonb);

  v_r1 := public.complete_onboarding(
    'key-a-1', '1111111111111111', 'Pop A', null, 26::smallint, 162, 58,
    'Asia/Kolkata', 'tracking', 'v1', 'v1',
    '{"cycle_regularity":"Yes","usual_flow":"light","last_period_start_date":"2026-12-01"}'::jsonb,
    array[]::text[], true, 'v1', 'granted', 'v1', '2026-12-01', 'light',
      (select updated_at from public.onboarding_drafts where user_id=auth.uid())
  );
  if (v_r1->>'replayed')::boolean is not false then
    raise exception 'FAIL: expected initial replayed=false';
  end if;

  -- Identical retry replays original result
  v_r2 := public.complete_onboarding(
    'key-a-1', '1111111111111111', 'Pop A', null, 26::smallint, 162, 58,
    'Asia/Kolkata', 'tracking', 'v1', 'v1',
    '{"cycle_regularity":"Yes","usual_flow":"light","last_period_start_date":"2026-12-01"}'::jsonb,
    array[]::text[], true, 'v1', 'granted', 'v1', '2026-12-01', 'light'
  );
  if (v_r2->>'replayed')::boolean is not true or (v_r2->>'questionnaire_id') <> (v_r1->>'questionnaire_id') then
    raise exception 'FAIL: identical retry did not replay cleanly';
  end if;

  -- Same key, different hash -> 23505
  v_ok := false;
  begin
    perform public.complete_onboarding(
      'key-a-1', '2222222222222222', 'Pop A', null, 26::smallint, 162, 58,
      'Asia/Kolkata', 'both', 'v1', 'v1',
      '{"cycle_regularity":"Yes","usual_flow":"light","last_period_start_date":"2026-12-01"}'::jsonb,
      array[]::text[], true, 'v1', 'granted', 'v1', '2026-12-01', 'light'
    );
  exception when sqlstate '23505' then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FAIL: conflicting hash with same key accepted'; end if;

  -- DIFFERENT idempotency key for already-completed user -> 23505
  v_ok := false;
  begin
    perform public.complete_onboarding(
      'key-a-DIFFERENT', '1111111111111111', 'Pop A', null, 26::smallint, 162, 58,
      'Asia/Kolkata', 'tracking', 'v1', 'v1',
      '{"cycle_regularity":"Yes","usual_flow":"light","last_period_start_date":"2026-12-01"}'::jsonb,
      array[]::text[], true, 'v1', 'granted', 'v1', '2026-12-01', 'light'
    );
  exception when sqlstate '23505' then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FAIL: different idempotency key bypassed single onboarding invariant'; end if;

  -- Direct duplicate basic_onboarding questionnaire insert -> 23505
  v_ok := false;
  begin
    insert into public.questionnaires (kind, version, schema_version, answers)
    values ('basic_onboarding', 'v1', 'v1', '{"onboarding_skipped_all_optional":true}'::jsonb);
  exception when sqlstate '23505' then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FAIL: duplicate direct basic_onboarding insert accepted'; end if;

  -- Stale draft insert after completion -> 23505
  v_ok := false;
  begin
    insert into public.onboarding_drafts (current_step, answers)
    values ('basic', '{"draft_display_name":"Stale"}'::jsonb);
  exception when sqlstate '23505' then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FAIL: stale draft accepted after completion'; end if;

  -- ---------------------------------------------------------------------------
  -- 2. Explicit symptoms_confirmed semantics & constraints on daily_logs
  -- ---------------------------------------------------------------------------
  -- Legacy ambiguous empty array (allowed; stays unconfirmed)
  insert into public.daily_logs (log_date, pelvic_pain, symptoms, symptoms_confirmed)
  values ('2026-12-10', null, '{}'::text[], null);

  -- Confirmed symptom-free
  insert into public.daily_logs (log_date, pelvic_pain, symptoms, symptoms_confirmed)
  values ('2026-12-11', 0, '{}'::text[], true);

  -- Reject symptoms_confirmed = true when symptoms IS NULL
  v_ok := false;
  begin
    insert into public.daily_logs (log_date, pelvic_pain, symptoms, symptoms_confirmed)
    values ('2026-12-12', 1, null, true);
  exception when sqlstate '23514' then
    v_ok := true;
  end;
  if not v_ok then raise exception 'FAIL: symptoms_confirmed=true with NULL symptoms accepted'; end if;

  -- ---------------------------------------------------------------------------
  -- 3. Populate Patient B with records in EVERY mutable table
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', v_uid_b::text, true);
  perform public.complete_onboarding(
    'key-b-1', 'bbbbbbbbbbbbbbbb', 'Pop B', null, 29::smallint, 165, 62,
    'UTC', 'both', 'v1', 'v1',
    '{"cycle_regularity":"No","usual_flow":"heavy","last_period_start_date":"2026-12-03"}'::jsonb,
    array[]::text[], true, 'v1', 'declined', 'v1', '2026-12-03', 'heavy'
  );
  insert into public.daily_logs (log_date, pelvic_pain, symptoms, symptoms_confirmed)
  values ('2026-12-11', 7, array['cramps'], true);

  -- Positive owner reads for B
  select count(*) into v_cnt from public.profiles; if v_cnt <> 1 then raise exception 'FAIL: B profile count %', v_cnt; end if;
  select count(*) into v_cnt from public.daily_logs; if v_cnt <> 1 then raise exception 'FAIL: B daily_logs count %', v_cnt; end if;
  select count(*) into v_cnt from public.questionnaires; if v_cnt <> 1 then raise exception 'FAIL: B questionnaires count %', v_cnt; end if;
  select count(*) into v_cnt from public.menstrual_cycles; if v_cnt <> 1 then raise exception 'FAIL: B cycles count %', v_cnt; end if;
  select count(*) into v_cnt from public.consent_records; if v_cnt <> 2 then raise exception 'FAIL: B consents count %', v_cnt; end if;
  select count(*) into v_cnt from public.onboarding_submissions; if v_cnt <> 1 then raise exception 'FAIL: B submissions count %', v_cnt; end if;

  -- Cross-user write attempts by B against A's rows MUST affect 0 rows
  update public.profiles set display_name = 'HACKED' where user_id = v_uid_a;
  get diagnostics v_affected = row_count;
  if v_affected <> 0 then raise exception 'FAIL: B updated A profile'; end if;

  update public.daily_logs set pelvic_pain = 10 where log_date = '2026-12-10';
  get diagnostics v_affected = row_count;
  if v_affected <> 0 then raise exception 'FAIL: B updated A daily_log'; end if;

  delete from public.menstrual_cycles where start_date = '2026-12-01';
  get diagnostics v_affected = row_count;
  if v_affected <> 0 then raise exception 'FAIL: B deleted A cycle'; end if;

  -- Switch back to A and verify A's data untouched + consent withdrawal
  perform set_config('request.jwt.claim.sub', v_uid_a::text, true);
  select count(*) into v_cnt from public.profiles where display_name = 'Pop A';
  if v_cnt <> 1 then raise exception 'FAIL: A profile altered'; end if;
  select count(*) into v_cnt from public.daily_logs where log_date = '2026-12-10' and pelvic_pain is null and symptoms_confirmed is null;
  if v_cnt <> 1 then raise exception 'FAIL: A legacy daily_log altered'; end if;
  select count(*) into v_cnt from public.menstrual_cycles where start_date = '2026-12-01';
  if v_cnt <> 1 then raise exception 'FAIL: A cycle deleted'; end if;

  -- Verify A starts eligible in research view, then withdraws cleanly
  reset role;
  select count(*) into v_cnt from public.current_research_participants where user_id = v_uid_a;
  if v_cnt <> 1 then raise exception 'FAIL: A should be eligible before withdrawal'; end if;

  -- Simulate a later withdrawal timestamp via service_role (client cannot set captured_at)
  perform set_config('role', 'service_role', true);
  insert into public.consent_records (user_id, purpose, decision, policy_version, capture_source, captured_at)
  values (v_uid_a, 'research', 'withdrawn', 'v1', 'settings', now() + interval '1 second');

  reset role;
  select count(*) into v_cnt from public.current_research_participants where user_id = v_uid_a;
  if v_cnt <> 0 then raise exception 'FAIL: A remained eligible after withdrawal'; end if;
end $$;

rollback;
\echo 'SINGLE_ONBOARDING_SYMPTOMS_AND_POPULATED_RLS_PASSED'
