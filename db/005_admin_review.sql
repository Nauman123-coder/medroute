-- 005_admin_review.sql

-- Admins can read every doctor profile and location, including paused ones
create policy "admins read all doctors"
  on public.doctors for select to authenticated
  using (public.is_admin());

create policy "admins read all locations"
  on public.practice_locations for select to authenticated
  using (public.is_admin());

-- Approval requires both checks to be recorded in the checklist
create or replace function public.require_checklist_before_approval()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if coalesce((new.verification ->> 'register_valid')::boolean, false) is not true
       or coalesce((new.verification ->> 'facility_confirmed')::boolean, false) is not true then
      raise exception 'verification_incomplete';
    end if;
  end if;
  return new;
end;
$$;

create trigger doctor_submissions_require_checklist
  before update on public.doctor_submissions
  for each row execute function public.require_checklist_before_approval();