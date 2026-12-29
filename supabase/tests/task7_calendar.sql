-- Run in a disposable database after the Task 7 calendar patch.
begin;
set local timezone='UTC';
do $test$
declare
  uid uuid := gen_random_uuid();
  zone_name text;
  local_day date;
  result jsonb;
  attempt int;
begin
  foreach zone_name in array array['Pacific/Kiritimati','Etc/GMT+12','Asia/Kolkata','UTC'] loop
    reset role;
    uid := gen_random_uuid();
    insert into auth.users(id) values(uid);
    perform set_config('request.jwt.claim.sub',uid::text,true);
    set local role authenticated;
    local_day := (now() at time zone zone_name)::date;
    for attempt in 1..2 loop
      result := public.complete_onboarding('calendar-'||zone_name,'aaaaaaaaaaaaaaaa','Fictional',
        p_age_years=>26::smallint,p_timezone=>zone_name,p_goal_preference=>'tracking',
        p_answers=>jsonb_build_object('last_period_start_date',local_day),
        p_terms_privacy_accepted=>true,p_last_period_start_date=>local_day);
      if (result->>'replayed')::boolean is distinct from (attempt=2)
        or current_setting('TimeZone') <> 'UTC' then raise exception 'Replay or zone leak %',zone_name; end if;
    end loop;
    begin
      perform public.complete_onboarding('future-'||zone_name,'bbbbbbbbbbbbbbbb','Fictional',
        p_age_years=>26::smallint,p_timezone=>zone_name,p_goal_preference=>'tracking',
        p_answers=>jsonb_build_object('last_period_start_date',local_day+1),
        p_terms_privacy_accepted=>true,p_last_period_start_date=>local_day+1);
      raise exception 'Accepted tomorrow %',zone_name;
    exception when invalid_parameter_value then
      if sqlerrm <> 'last_period_start_date cannot be in the future' then raise; end if;
    end;
  end loop;
  reset role;
  if (select count(*) from public.onboarding_submissions where idempotency_key like 'calendar-%') <> 4 or
     (select count(*) from public.questionnaires where idempotency_key like 'calendar-%') <> 4 then
    raise exception 'Duplicate submission';
  end if;
end $test$;
rollback;
