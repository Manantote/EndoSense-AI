import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const db=new PGlite()
const run=s=>db.exec(s)
const a='00000000-0000-4000-8000-000000000001', b=a.slice(0,-1)+'2'
await run(`create role authenticated; create role anon; create role service_role bypassrls;
create schema auth; grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'),('${b}');
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;`)
await run(readFileSync(new URL('../supabase/migrations/20261215000100_endosense.sql',import.meta.url),'utf8'))
const login=id=>run(`set role authenticated; set test.uid='${id}'`)
const tables=['profiles','questionnaires','daily_logs','wearable_daily','screening_results']
async function check(n){
 for(const t of tables) assert.equal((await db.query('select * from '+t)).rows.length,n,t)
}
const denied=(s,c='42501')=>assert.rejects(run(s),e=>e.code===c)
const log=v=>`insert into daily_logs(log_date,pelvic_pain) values(current_date,${v})`
const prediction=`insert into screening_results(user_id,model_version,window_start,window_end,score,explanation) values('${a}','demo',current_date,current_date,0.2,'{}')`
const wearable=`insert into wearable_daily(user_id,provider,log_date,steps) values('${a}','demo',current_date,0)`
await run('set role anon')
for(const t of tables) await denied('select * from '+t)
await login(a)
await run("insert into profiles(display_name) values ('Demo'); insert into questionnaires(version,answers) values ('v1','{\"q1\":true}')")
await denied(log(11),'23514')
await run(log(4))
await denied(log(5),'23505')
await run(log(6)+' on conflict(user_id,log_date) do update set pelvic_pain=excluded.pelvic_pain,log_date=excluded.log_date')
await denied(prediction)
await denied(wearable)
await run('set role service_role;'+prediction+';'+wearable)
await login(a)
await check(1)
await login(b)
await check(0)
await denied(`insert into profiles(user_id,display_name) values ('${a}','Other')`)
await run('update daily_logs set pelvic_pain=1; delete from daily_logs')
await run(log(2))
await login(a)
assert.equal((await db.query('select pelvic_pain from daily_logs')).rows[0].pelvic_pain,6)
await run(`reset role; delete from auth.users where id='${a}'`)
await login(a)
await check(0)
await login(b)
assert.equal((await db.query('select * from daily_logs')).rows.length,1)
console.log('PASS: migration, roles, ownership, constraints, upsert, cascade')
await db.close()
