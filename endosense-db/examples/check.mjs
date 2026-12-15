// Hosted test for a development project only. Use two new fake accounts.
import {createClient} from '@supabase/supabase-js'
import {endosense} from './endosense.mjs'
import assert from 'node:assert/strict'
const env=process.env
const client=()=>createClient(env.PROJECT_URL,env.PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
async function signIn(letter){
 const db=client()
 const {error}=await db.auth.signInWithPassword({email:env['EMAIL_'+letter],password:env['PASSWORD_'+letter]})
 if(error) throw error
 return endosense(db)
}
const a=await signIn('A'), b=await signIn('B')
const empty={profile:null,questionnaire:null,days:[],wearables:[],screening:null}
assert.deepEqual(await a.dashboard(),empty,'Use a fresh demo account A')
assert.deepEqual(await b.dashboard(),empty,'Use a fresh demo account B')
await a.saveProfile('Example A')
await a.submit('demo-v1',{q1:true})
for(const pelvic_pain of [3,5]) await a.saveDay({log_date:'2026-01-01',pelvic_pain})
const result=await a.dashboard()
assert.equal(result.days.length,1)
assert.equal(result.days[0].pelvic_pain,5)
assert.equal(result.profile.display_name,'Example A')
assert.equal(result.questionnaire.answers.q1,true)
assert.deepEqual(await b.dashboard(),empty,'B must see no data')
console.log('PASS — A saved data and B saw none. Delete both demo users in Auth.')
