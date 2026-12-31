-- =============================================================================
-- EndoSense AI — SQL RLS, Constraint, Transaction & Idempotency Regression Tests
-- =============================================================================
-- Designed for disposable local PostgreSQL / Supabase environments ONLY.
-- Uses fictional UUIDs and fictional test data. Never run against live patient
-- data or shared production projects.
--
-- Prerequisites in disposable DB:
--   - Roles: anon, authenticated, service_role (BYPASSRLS)
--   - Minimal auth.users table & auth.uid() helper (mirrors Supabase)
--   - Migrations applied:
--       1) supabase/migrations/20261215000100_endosense.sql
--       2) supabase/migrations/20261221000100_endosense_v2.sql
-- =============================================================================

\set ON_ERROR_STOP on

do $$
declare
  v_a uuid := '00000000-0000-4000-8000-00000000000a';
  v_b uuid := '00000000-0000-4000-8000-00000000000b';
  v_count integer;
  v_pain smallint;
  v_legacy_fatigue smallint;
  v_fatigue_level text;
  v_rpc_1 jsonb;
  v_rpc_2 jsonb;
  v_err text;
  v_code text;
begin
  -- Seed fictional auth users in disposable local auth schema
  insert into auth.users (id) values (v_a), (v_b) on conflict (id) do nothing;

  -- Seed pre-V2-style legacy fatigue row check (runs as table owner before role switch)
  insert into public.daily_logs (user_id, log_date, pelvic_pain, bleeding, fatigue, period_started)
  values (v_a, date '2026-11-01', 4, 'moderate', 7, false);

  -- ---------------------------------------------------------------------------
  -- Test 1: Anonymous access rejected on all application tables and RPC
  -- ---------------------------------------------------------------------------
  set local role anon;
  perform set_config('request.jwt.claim.sub', '', true);
  foreach v_err in array array[
    'profiles', 'questionnaires', 'daily_logs', 'wearable_daily',
    'screening_results', 'onboarding_drafts', 'consent_records',
    'menstrual_cycles', 'onboarding_submissions'
  ] loop
    begin
      execute format('select count(*) from public.%I', v_err);
      raise exception 'FAIL: anon could SELECT from %', v_err;
    exception when sqlstate '42501' then
      null;
    end;
  end loop;

  begin
    perform public.complete_onboarding(
      'anon-key', '0123456789abcdef', 'Anon', null, 25::smallint, null, null,
      null, 'tracking', 'v1', 'v1', '{"q":1}'::jsonb, '{}', true, 'v1', null, 'v1', null, null
    );
    raise exception 'FAIL: anon could execute complete_onboarding';
  exception when sqlstate '42501' then
    null;
  end;
  reset role;

  -- ---------------------------------------------------------------------------
  -- Test 2: Patient A authorized operations + constraints
  -- ---------------------------------------------------------------------------
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', v_a::text, true);

  -- Draft save & read
  insert into public.onboarding_drafts (current_step, answers, skipped_question_ids, goal_preference)
  values ('basic', '{"draft_display_name":"Fictional A"}'::jsonb, array['taking_medications'], 'tracking');
  select count(*) into v_count from public.onboarding_drafts;
  if v_count <> 1 then raise exception 'FAIL: Patient A cannot read own draft'; end if;

  -- Protected column privilege test: cannot directly mutate onboarding_status
  begin
    insert into public.profiles (display_name, onboarding_status) values ('Fictional A', 'completed');
    raise exception 'FAIL: authenticated could insert onboarding_status directly';
  exception when sqlstate '42501' then
    null;
  end;

  -- Forged ownership rejected
  begin
    insert into public.daily_logs (user_id, log_date, pelvic_pain) values (v_b, date '2026-11-02', 2);
    raise exception 'FAIL: Patient A could forge user_id on daily_logs';
  exception when sqlstate '42501' then
    null;
  end;

  -- Legacy fatigue preserved intact (no silent conversion)
  select fatigue, fatigue_level into v_legacy_fatigue, v_fatigue_level
  from public.daily_logs where log_date = date '2026-11-01';
  if v_legacy_fatigue <> 7 or v_fatigue_level is not null then
    raise exception 'FAIL: legacy fatigue was altered (fatigue=%, level=%)', v_legacy_fatigue, v_fatigue_level;
  end if;

  -- Invalid pain values rejected
  begin
    insert into public.daily_logs (log_date, pelvic_pain) values (date '2026-11-02', 11);
    raise exception 'FAIL: pelvic_pain = 11 accepted';
  exception when sqlstate '23514' then null;
  end;
  begin
    insert into public.daily_logs (log_date, pelvic_pain) values (date '2026-11-02', -1);
    raise exception 'FAIL: pelvic_pain = -1 accepted';
  exception when sqlstate '23514' then null;
  end;

  -- Invalid bleeding value rejected (UI 'Medium' must be mapped in API, rejected in DB)
  begin
    insert into public.daily_logs (log_date, bleeding) values (date '2026-11-02', 'Medium');
    raise exception 'FAIL: bleeding = Medium accepted directly in DB';
  exception when sqlstate '23514' then null;
  end;

  -- Invalid fatigue_level rejected
  begin
    insert into public.daily_logs (log_date, fatigue_level) values (date '2026-11-02', 'extreme');
    raise exception 'FAIL: invalid fatigue_level accepted';
  exception when sqlstate '23514' then null;
  end;

  -- NULL pain (skipped) accepted; explicit 0 pain accepted separately
  insert into public.daily_logs (log_date, pelvic_pain, bleeding, fatigue_level, symptoms, daily_impact, medication_taken)
  values (date '2026-11-02', null, 'none', 'mild', array['cramps', 'bloating'], 'a_little', 'no');
  insert into public.daily_logs (log_date, pelvic_pain, bleeding, fatigue_level, symptoms)
  values (date '2026-11-03', 0, 'spotting', 'none', '{}'::text[]);

  select pelvic_pain into v_pain from public.daily_logs where log_date = date '2026-11-02';
  if v_pain is not null then raise exception 'FAIL: skipped pain did not remain NULL'; end if;
  select pelvic_pain into v_pain from public.daily_logs where log_date = date '2026-11-03';
  if v_pain is distinct from 0 then raise exception 'FAIL: explicit 0 pain not preserved'; end if;

  -- Duplicate daily log rejected (23505)
  begin
    insert into public.daily_logs (log_date, pelvic_pain) values (date '2026-11-03', 5);
    raise exception 'FAIL: duplicate daily log allowed';
  exception when sqlstate '23505' then null;
  end;

  -- Upsert works cleanly
  insert into public.daily_logs (log_date, pelvic_pain, bleeding)
  values (date '2026-11-03', 2, 'light')
  on conflict (user_id, log_date) do update
    set pelvic_pain = excluded.pelvic_pain,
        bleeding = excluded.bleeding;
  select pelvic_pain into v_pain from public.daily_logs where log_date = date '2026-11-03';
  if v_pain <> 2 then raise exception 'FAIL: daily log upsert did not update value'; end if;

  -- Invalid menstrual cycle dates rejected
  begin
    insert into public.menstrual_cycles (start_date, end_date)
    values (date '2026-11-10', date '2026-11-05');
    raise exception 'FAIL: cycle end_date < start_date accepted';
  exception when sqlstate '23514' then null;
  end;

  -- Valid cycle created
  insert into public.menstrual_cycles (start_date, end_date, flow, source)
  values (date '2026-10-15', date '2026-10-19', 'moderate', 'patient_reported');

  -- Partial failure in atomic complete_onboarding leaves NO partial rows
  begin
    perform public.complete_onboarding(
      'onb-fail-1', 'abcdef0123456789abcdef', 'Fictional A', null, 26::smallint,
      162, 58, 'Asia/Kolkata', 'invalid_goal', 'v1', 'v1',
      '{"menarche_age_years":12}'::jsonb, '{}', true, 'v1', 'declined', 'v1',
      date '2026-11-01', 'light',
      (select updated_at from public.onboarding_drafts where user_id=auth.uid())
    );
    raise exception 'FAIL: invalid goal_preference succeeded';
  exception when sqlstate '22023' then null;
  end;

  select count(*) into v_count from public.onboarding_submissions;
  if v_count <> 0 then raise exception 'FAIL: failed onboarding wrote submission ledger'; end if;
  select count(*) into v_count from public.consent_records;
  if v_count <> 0 then raise exception 'FAIL: failed onboarding wrote consent row'; end if;

  -- Successful atomic onboarding completion
  v_rpc_1 := public.complete_onboarding(
    'onb-ok-1', '11111111111111111111', 'Fictional A', null, 26::smallint,
    162, 58, 'Asia/Kolkata', 'both', 'v1', 'v1',
    '{"menarche_age_years":12,"cycle_regularity":"Yes"}'::jsonb,
    array['taking_medications'], true, 'v1', 'granted', 'v1',
    date '2026-11-01', 'light',
      (select updated_at from public.onboarding_drafts where user_id=auth.uid())
  );
  if (v_rpc_1->>'status') <> 'completed' or (v_rpc_1->>'replayed')::boolean <> false then
    raise exception 'FAIL: unexpected RPC response: %', v_rpc_1;
  end if;

  -- Draft cleared after completion
  select count(*) into v_count from public.onboarding_drafts;
  if v_count <> 0 then raise exception 'FAIL: onboarding draft not cleared after completion'; end if;

  -- Idempotent retry with SAME key + hash creates NO duplicate rows
  v_rpc_2 := public.complete_onboarding(
    'onb-ok-1', '11111111111111111111', 'Fictional A', null, 26::smallint,
    162, 58, 'Asia/Kolkata', 'both', 'v1', 'v1',
    '{"menarche_age_years":12,"cycle_regularity":"Yes"}'::jsonb,
    array['taking_medications'], true, 'v1', 'granted', 'v1',
    date '2026-11-01', 'light'
  );
  if (v_rpc_2->>'replayed')::boolean <> true
     or (v_rpc_2->>'questionnaire_id') <> (v_rpc_1->>'questionnaire_id') then
    raise exception 'FAIL: idempotent replay did not match original response';
  end if;

  select count(*) into v_count from public.questionnaires;
  if v_count <> 1 then raise exception 'FAIL: retry duplicated questionnaire (%)', v_count; end if;
  select count(*) into v_count from public.consent_records;
  if v_count <> 2 then raise exception 'FAIL: retry duplicated consent records (%)', v_count; end if;

  -- Reusing same idempotency key with DIFFERENT hash rejected (23505)
  begin
    perform public.complete_onboarding(
      'onb-ok-1', '22222222222222222222', 'Fictional A', null, 26::smallint,
      162, 58, 'Asia/Kolkata', 'tracking', 'v1', 'v1',
      '{"menarche_age_years":13}'::jsonb, '{}', true, 'v1', 'declined', 'v1',
      null, null
    );
    raise exception 'FAIL: conflicting idempotency key accepted';
  exception when sqlstate '23505' then null;
  end;

  -- Questionnaire & consent history immutability
  begin
    delete from public.questionnaires;
    raise exception 'FAIL: authenticated could DELETE questionnaire history';
  exception when sqlstate '42501' then null;
  end;
  begin
    update public.questionnaires set version = 'tampered';
    raise exception 'FAIL: authenticated could UPDATE questionnaire history';
  exception when sqlstate '42501' then null;
  end;
  begin
    update public.consent_records set decision = 'declined';
    raise exception 'FAIL: authenticated could UPDATE consent history';
  exception when sqlstate '42501' then null;
  end;
  begin
    delete from public.consent_records;
    raise exception 'FAIL: authenticated could DELETE consent history';
  exception when sqlstate '42501' then null;
  end;

  -- Append-only consent withdrawal works cleanly
  insert into public.consent_records (purpose, decision, policy_version, capture_source)
  values ('research', 'withdrawn', 'v1', 'settings');
  select count(*) into v_count from public.consent_records where purpose = 'research';
  if v_count <> 2 then raise exception 'FAIL: consent withdrawal did not append history row'; end if;

  -- Cannot write wearable_daily or screening_results as authenticated
  begin
    insert into public.wearable_daily (log_date, provider, steps) values (date '2026-11-03', 'demo', 5000);
    raise exception 'FAIL: authenticated could write wearable_daily';
  exception when sqlstate '42501' then null;
  end;
  begin
    insert into public.screening_results (model_version, window_start, window_end, explanation)
    values ('demo-v0', date '2026-11-01', date '2026-11-03', '{}'::jsonb);
    raise exception 'FAIL: authenticated could forge screening_results';
  exception when sqlstate '42501' then null;
  end;

  -- ---------------------------------------------------------------------------
  -- Test 3: Patient B isolation (cross-user READ/UPDATE/DELETE blocked)
  -- ---------------------------------------------------------------------------
  perform set_config('request.jwt.claim.sub', v_b::text, true);

  foreach v_err in array array[
    'profiles', 'questionnaires', 'daily_logs', 'onboarding_drafts',
    'consent_records', 'menstrual_cycles', 'onboarding_submissions',
    'wearable_daily', 'screening_results'
  ] loop
    execute format('select count(*) from public.%I', v_err) into v_count;
    if v_count <> 0 then
      raise exception 'FAIL: Patient B could read % row(s) of Patient A in %', v_count, v_err;
    end if;
  end loop;

  -- Cross-user UPDATE & DELETE affect 0 rows
  update public.daily_logs set pelvic_pain = 9;
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'FAIL: Patient B updated Patient A daily_logs'; end if;

  delete from public.daily_logs;
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'FAIL: Patient B deleted Patient A daily_logs'; end if;

  update public.menstrual_cycles set flow = 'heavy';
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'FAIL: Patient B updated Patient A menstrual_cycles'; end if;

  delete from public.menstrual_cycles;
  get diagnostics v_count = row_count;
  if v_count <> 0 then raise exception 'FAIL: Patient B deleted Patient A menstrual_cycles'; end if;

  -- Patient B creates own record; verify Patient A data intact afterwards
  insert into public.daily_logs (log_date, pelvic_pain, bleeding)
  values (date '2026-11-03', 8, 'heavy');

  -- Expired / missing token rejected inside RPC
  perform set_config('request.jwt.claim.sub', '', true);
  begin
    perform public.complete_onboarding(
      'expired-1', '99999999999999999999', 'Expired', null, 22::smallint, null, null,
      null, 'tracking', 'v1', 'v1', '{"q":1}'::jsonb, '{}', true, 'v1', null, 'v1', null, null
    );
    raise exception 'FAIL: empty auth.uid() allowed RPC execution';
  exception when sqlstate '42501' then null;
  end;

  -- Confirm Patient A data was completely untouched by Patient B
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  select pelvic_pain into v_pain from public.daily_logs where log_date = date '2026-11-03';
  if v_pain <> 2 then raise exception 'FAIL: Patient A row mutated (expected 2, got %)', v_pain; end if;
  select count(*) into v_count from public.daily_logs;
  if v_count <> 3 then raise exception 'FAIL: Patient A daily_logs count changed (%)', v_count; end if;

  reset role;

  -- Test 4: service_role writes descriptive screening_result with NULL score
  set local role service_role;
  insert into public.screening_results (
    user_id, model_version, window_start, window_end, score, explanation,
    assessment_type, status, result_summary, is_research_demo, feature_schema_version
  ) values (
    v_a, 'descriptive-v1', date '2026-11-01', date '2026-11-03', null, '{}'::jsonb,
    'descriptive_symptom_summary', 'recorded', '{"logged_days":3}'::jsonb, false, 'v1'
  );
  insert into public.wearable_daily (
    user_id, log_date, provider, steps, source_record_id
  ) values (
    v_a, date '2026-11-03', 'fictional_fit', 6420, 'rec-001'
  );
  reset role;

  -- Confirm Patient A sees own screening & wearable rows while Patient B sees 0
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  select count(*) into v_count from public.screening_results;
  if v_count <> 1 then raise exception 'FAIL: Patient A cannot read own screening_results'; end if;
  select count(*) into v_count from public.wearable_daily;
  if v_count <> 1 then raise exception 'FAIL: Patient A cannot read own wearable_daily'; end if;

  perform set_config('request.jwt.claim.sub', v_b::text, true);
  select count(*) into v_count from public.screening_results;
  if v_count <> 0 then raise exception 'FAIL: Patient B could read Patient A screening_results'; end if;
  select count(*) into v_count from public.wearable_daily;
  if v_count <> 0 then raise exception 'FAIL: Patient B could read Patient A wearable_daily'; end if;
  reset role;

  raise notice 'ALL SQL RLS, CONSTRAINT, ATOMICITY, AND IDEMPOTENCY REGRESSION TESTS PASSED';
end $$;
