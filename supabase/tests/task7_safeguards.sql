-- Disposable database only. Run after V2 and review/task7_patient_safeguards.sql.
begin;
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  n int;
begin
  insert into auth.users(id) values (a), (b);
  set local role service_role;
  insert into public.screening_results(user_id, model_version, window_start, window_end,
    explanation, assessment_type, status, is_research_demo)
    select a, 'fictional', current_date, current_date, '{}', kind, state, demo
    from unnest(array['research_classifier','statistical_summary','descriptive_symptom_summary']) kind
    cross join unnest(array['experimental','recorded','withdrawn','superseded']) state
    cross join unnest(array[true,false]) demo;
  insert into public.screening_results(user_id, model_version, window_start, window_end,
    explanation, assessment_type, status, is_research_demo, score)
    values(a,'fictional',current_date,current_date,'{}','statistical_summary','recorded',false,0.2);
  insert into public.consent_records(user_id, purpose, decision, policy_version, captured_at)
    values (a,'research','granted','v1',now()-interval '1 hour'),
           (b,'research','granted','older',now());
  if (select count(*) from public.current_research_participants where user_id in (a,b)) <> 1 then
    raise exception 'Unexpected grant state';
  end if;
  reset role;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub', a::text, true);
  select count(*) into n from public.screening_results;
  if n <> 2 or exists(select 1 from public.screening_results where status <> 'recorded'
     or is_research_demo or assessment_type = 'research_classifier' or score is not null) then
    raise exception 'Unsafe patient output';
  end if;
  insert into public.consent_records(purpose, decision, policy_version) values ('research','withdrawn','v1');
  begin
    insert into public.onboarding_drafts(answers,skipped_question_ids)
      values ('{"usual_flow":"light"}',array['usual_flow']);
    raise exception 'Overlap accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.complete_onboarding('fictional-a','aaaaaaaaaaaaaaaa','Fictional',null,26::smallint,
      null,null,null,'tracking','v1','v1','{"menarche_age_years":6}','{}',true);
    raise exception 'Invalid RPC accepted';
  exception when check_violation then null;
  end;
  begin
    perform public.complete_onboarding('fictional-b','bbbbbbbbbbbbbbbb','Fictional',null,26::smallint,
      null,null,null,'tracking','v1','v1','{"usual_flow":"light"}','{}',true,'v1',null,'v1',null,'heavy');
    raise exception 'Contradictory RPC accepted';
  exception when invalid_parameter_value then null;
  end;
  if has_function_privilege('authenticated', 'public.complete_onboarding_v2_internal(text,text,text,date,smallint,numeric,numeric,text,text,text,text,jsonb,text[],boolean,text,text,text,date,text)', 'EXECUTE') then
    raise exception 'Internal RPC still callable';
  end if;
  if exists(select 1 from public.profiles) then raise exception 'Partial profile after rollback'; end if;
  perform set_config('request.jwt.claim.sub', b::text, true);
  if exists(select 1 from public.screening_results) then raise exception 'Other patient visible'; end if;
  reset role;
  set local role service_role;
  if exists(select 1 from public.current_research_participants where user_id in (a,b)) then
    raise exception 'Withdrawal or policy mismatch ignored';
  end if;
  reset role;
end $$;
rollback;
