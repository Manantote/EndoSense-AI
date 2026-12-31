-- Read-only. Returns catalog metadata only, without row contents or function source.
with objects as (
  select c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relname in ('profiles','questionnaires','daily_logs',
    'onboarding_drafts','onboarding_submissions','consent_records','menstrual_cycles',
    'screening_results','wearable_daily','current_research_participants')
), checks as (
  select 'table' as section, relname::text as item,
    format('rls=%s forced=%s anon_read=%s owner_role_read=%s',relrowsecurity,relforcerowsecurity,
    has_table_privilege('anon',oid,'SELECT'),has_table_privilege('authenticated',oid,'SELECT')) as detail
  from objects
  union all
  select 'policy',tablename||'.'||policyname,concat_ws(' ',permissive,cmd,roles::text,
    case when tablename='screening_results' then qual end)
  from pg_policies where schemaname='public' and tablename in (select relname from objects)
  union all
  select 'rpc',p.proname,format('args=%s returns=%s definer=%s anon=%s authenticated=%s service=%s',
    oidvectortypes(p.proargtypes),pg_get_function_result(p.oid),p.prosecdef,
    has_function_privilege('anon',p.oid,'execute'),has_function_privilege('authenticated',p.oid,'execute'),
    has_function_privilege('service_role',p.oid,'execute'))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
    and p.proname in ('complete_onboarding','complete_onboarding_v2_internal','check_basic_answers_v1')
  union all
  select 'columns',o.relname,string_agg(a.attname||' '||format_type(a.atttypid,a.atttypmod),', ' order by a.attnum)
  from objects o join pg_attribute a on a.attrelid=o.oid where a.attnum>0 and not a.attisdropped
  group by o.relname
  union all
  select 'trigger',o.relname||'.'||t.tgname,p.proname::text
  from objects o join pg_trigger t on t.tgrelid=o.oid join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal
  union all
  select 'unique',o.relname,pg_get_indexdef(i.indexrelid)
  from objects o join pg_index i on i.indrelid=o.oid where i.indisunique
)
select * from checks order by section,item;

-- Compare with a fresh V2 installation. Checksums are for drift detection only.
with c as (
  select oid,relname from pg_class where relnamespace='public'::regnamespace
  and relname in ('profiles','daily_logs','menstrual_cycles','wearable_daily','screening_results',
    'onboarding_submissions','onboarding_drafts','questionnaires','consent_records')
), f as (
  select * from pg_proc where pronamespace='public'::regnamespace and proname='complete_onboarding'
)
select 'source' test,md5(replace(prosrc,chr(13),'')) result from f
union all select 'args',md5(proargnames::text || oidvectortypes(proargtypes)) from f
union all select 'columns',md5(string_agg(concat_ws('/',relname,attname,format_type(atttypid,atttypmod),attnotnull),
  ',' order by relname collate "C",attnum)) from c join pg_attribute on attrelid=c.oid where attnum>0 and not attisdropped
union all select 'policies',md5(string_agg(concat_ws('/',tablename,policyname,roles,cmd,permissive,qual,with_check),
  ',' order by tablename collate "C",policyname collate "C")) from pg_policies
  where schemaname='public' and tablename in(select relname from c)
union all select 'triggers',md5(string_agg(tgname,',' order by tgname collate "C"))
  from pg_trigger where not tgisinternal and tgrelid in(select oid from c)
union all select 'grants',md5(string_agg(concat_ws('/',table_name,column_name,privilege_type),
  ',' order by table_name collate "C",column_name collate "C",privilege_type collate "C"))
  from information_schema.column_privileges where table_schema='public' and grantee='authenticated'
  and table_name in(select relname from c) order by 1;

-- Compare behavior without relying on policy labels or their sort order.
with p as (
  select concat_ws('|',tablename,cmd,roles,permissive,coalesce(qual,'-'),coalesce(with_check,'-')) rule
  from pg_policies where schemaname='public' and tablename in
    ('profiles','daily_logs','menstrual_cycles','wearable_daily','screening_results',
     'onboarding_submissions','onboarding_drafts','questionnaires','consent_records')
)
select count(*) rules,md5(string_agg(rule,',' order by rule collate "C")) behavior,
  (select count(*) from pg_proc where pronamespace='public'::regnamespace
    and proname in ('check_basic_answers_v1','complete_onboarding_v2_internal')) conflicts,
  (select count(*) from pg_trigger where tgname in ('check_basic_draft','check_basic_submission')) triggers,
  (select count(*) from pg_policies where schemaname='public' and policyname='patient_descriptive_only') policies
from p;
