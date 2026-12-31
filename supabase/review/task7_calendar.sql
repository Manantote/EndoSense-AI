begin;
set local lock_timeout = '5s';
do $patch$
declare
  target regprocedure := 'public.complete_onboarding(text,text,text,date,smallint,numeric,numeric,text,text,text,text,jsonb,text[],boolean,text,text,text,date,text)'::regprocedure;
  marker text := 'return public.complete_onboarding_v2_internal(';
  definition text;
begin
  execute format('alter function %s set timezone to %L',target,'UTC');
  definition := pg_get_functiondef(target);
  if strpos(definition,marker)=0 or strpos(definition,'pg_timezone_names')>0 then
    raise exception 'Expected unpatched Task 7 wrapper';
  end if;
  execute replace(definition,marker,$body$if p_timezone is not null and exists (
    select 1 from pg_catalog.pg_timezone_names where name = p_timezone
  ) then
    perform pg_catalog.set_config('TimeZone',p_timezone,true);
  end if;
  $body$ || marker);
end $patch$;
commit;
