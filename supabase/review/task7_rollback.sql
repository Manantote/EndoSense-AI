-- Only for a committed Task 7 candidate on the verified V2 baseline.
-- Reverts schema protections. No data deletion or cascading drops.
begin;
set local lock_timeout = '5s';
drop function public.complete_onboarding(text, text, text, date, smallint, numeric, numeric, text, text, text, text, jsonb, text[], boolean, text, text, text, date, text);
alter function public.complete_onboarding_v2_internal(text, text, text, date, smallint, numeric, numeric, text, text, text, text, jsonb, text[], boolean, text, text, text, date, text)
  rename to complete_onboarding;
grant execute on function public.complete_onboarding(text, text, text, date, smallint, numeric, numeric, text, text, text, text, jsonb, text[], boolean, text, text, text, date, text)
  to authenticated, service_role;
drop trigger check_basic_submission on public.questionnaires;
drop trigger check_basic_draft on public.onboarding_drafts;
drop function public.check_basic_answers_v1();
drop view public.current_research_participants;
drop policy patient_descriptive_only on public.screening_results;
commit;
