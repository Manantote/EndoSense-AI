-- Supabase SQL Editor. Use a development project with two Auth demo users.
-- Replace both email addresses below. All writes are rolled back.
begin;
select set_config('demo.a',(select id::text from auth.users where email='demo-a@example.com'),true),
       set_config('demo.b',(select id::text from auth.users where email='demo-b@example.com'),true);
set local role authenticated;
do $$
declare a uuid:=nullif(current_setting('demo.a'),'')::uuid;
        b uuid:=nullif(current_setting('demo.b'),'')::uuid;
        d date:='2026-01-01';
begin
 if a is null or b is null or a=b then raise exception 'Choose two different demo users'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',a)::text,true);
 if auth.uid() is distinct from a then raise exception 'A session failed'; end if;
 insert into public.daily_logs(log_date,pelvic_pain) values(d,4);
 if not exists(select from public.daily_logs where log_date=d and user_id=a) then raise exception 'A cannot read'; end if;
 perform set_config('request.jwt.claims',json_build_object('sub',b)::text,true);
 if auth.uid() is distinct from b then raise exception 'B session failed'; end if;
 if exists(select from public.daily_logs where user_id=a) then raise exception 'B can read A'; end if;
 update public.daily_logs set pelvic_pain=9 where user_id=a;
 if found then raise exception 'B can edit A'; end if;
end $$;
select 'PASS - both demo users isolated' as result;
rollback;
