// Pass the SAME signed-in Supabase client used by login.
export function endosense(db) {
  async function data(query) {
    const {data,error}=await query
    if(error) throw error
    return data
  }
  return {
    saveProfile: display_name => data(db.from('profiles').upsert({display_name},{onConflict:'user_id'})),
    submit: (version,answers) => data(db.from('questionnaires').insert({version,answers})),
    saveDay: entry => data(db.from('daily_logs').upsert(entry,{onConflict:'user_id,log_date'})),
    async dashboard(){
      const latest=t=>data(db.from(t).select('*').order('created_at',{ascending:false}).limit(1).maybeSingle())
      const [profile,questionnaire,days,wearables,screening]=await Promise.all([
        latest('profiles'),latest('questionnaires'),
        data(db.from('daily_logs').select('*').order('log_date',{ascending:false}).limit(30)),
        data(db.from('wearable_daily').select('*').order('log_date',{ascending:false}).limit(90)),
        latest('screening_results')
      ])
      return {profile,questionnaire,days,wearables,screening}
    }
  }
}
