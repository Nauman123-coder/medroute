-- 003_doctor_profiles.sql
-- Doctor-owned profiles with admin approval. Run once, after 001 and 002.

-- 1. LIVE TABLES: new columns (existing sample rows stay approved and active)
alter table public.doctors
  add column owner_id uuid references auth.users(id) on delete set null,
  add column status text not null default 'approved'
    check (status in ('approved', 'hidden', 'removed')),
  add column pmdc_number text,
  add column practising_since int,
  add column languages text[] not null default '{}',
  add column gender text check (gender in ('female', 'male')),
  add column conditions_treated text[] not null default '{}',
  add column last_verified_at timestamptz,
  add column verified_by uuid references auth.users(id),
  add column consent_at timestamptz,
  add column consent_version text;
-- status: 'hidden' = the doctor paused the listing, 'removed' = taken down by an admin

alter table public.practice_locations
  add column last_confirmed_at timestamptz,
  add column active boolean not null default true;

create unique index doctors_one_profile_per_owner
  on public.doctors (owner_id) where owner_id is not null;

create unique index doctors_pmdc_unique
  on public.doctors (lower(pmdc_number))
  where pmdc_number is not null and status <> 'removed';

-- 2. HELPER FUNCTIONS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.patient_has_appointment_with(p_doctor uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.appointments a
    join public.practice_locations pl on pl.id = a.practice_location_id
    where pl.doctor_id = p_doctor and a.patient_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke execute on function public.patient_has_appointment_with(uuid) from public, anon;
grant execute on function public.patient_has_appointment_with(uuid) to authenticated;

-- 3. READ RULES: the public sees only approved doctors at active locations
drop policy "public read" on public.doctors;
drop policy "public read" on public.practice_locations;

create policy "public read approved doctors"
  on public.doctors for select
  using (status = 'approved');

create policy "owners read own doctor profile"
  on public.doctors for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "patients read doctors they booked"
  on public.doctors for select to authenticated
  using (public.patient_has_appointment_with(doctors.id));

create policy "public read active locations"
  on public.practice_locations for select
  using (
    active and exists (
      select 1 from public.doctors d
      where d.id = practice_locations.doctor_id and d.status = 'approved'
    )
  );

create policy "patients read booked locations"
  on public.practice_locations for select to authenticated
  using (
    exists (
      select 1 from public.appointments a
      where a.practice_location_id = practice_locations.id
        and a.patient_id = (select auth.uid())
    )
  );

-- 4. SUBMISSIONS
create table public.doctor_submissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid references public.doctors(id) on delete set null,
  status text not null default 'draft'
    check (status in ('draft', 'submitted', 'approved', 'rejected')),
  data jsonb not null default '{}'::jsonb,
  consent_at timestamptz,
  consent_version text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  review_note text,
  -- admin only: register check, facility call, evidence links
  verification jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- one open submission per doctor at a time
create unique index doctor_submissions_one_open_per_owner
  on public.doctor_submissions (owner_id)
  where status in ('draft', 'submitted', 'rejected');

create index on public.doctor_submissions (status);

alter table public.doctor_submissions enable row level security;

create policy "owners read own submissions"
  on public.doctor_submissions for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "admins manage submissions"
  on public.doctor_submissions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- no insert or update policy for doctors: they write only through the functions below

-- 5. DOCTOR FUNCTIONS
create or replace function public.save_submission_draft(p_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_doctor uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 50000 then
    raise exception 'invalid_data';
  end if;
  if exists (
    select 1 from public.doctor_submissions
    where owner_id = v_uid and status = 'submitted'
  ) then
    raise exception 'submission_under_review';
  end if;

  select id into v_id from public.doctor_submissions
  where owner_id = v_uid and status in ('draft', 'rejected');

  if v_id is not null then
    update public.doctor_submissions
    set data = p_data, status = 'draft', updated_at = now()
    where id = v_id;
    return v_id;
  end if;

  -- a doctor with a live profile is editing it
  select id into v_doctor from public.doctors
  where owner_id = v_uid and status in ('approved', 'hidden');

  insert into public.doctor_submissions (owner_id, doctor_id, data)
  values (v_uid, v_doctor, p_data)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.submit_submission(p_consent_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_sub public.doctor_submissions%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if coalesce(trim(p_consent_version), '') = '' then
    raise exception 'consent_required';
  end if;

  select * into v_sub from public.doctor_submissions
  where owner_id = v_uid and status = 'draft'
  for update;
  if not found then
    raise exception 'no_draft';
  end if;

  if coalesce(v_sub.data ->> 'full_name', '') = ''
     or coalesce(v_sub.data ->> 'pmdc_number', '') = ''
     or coalesce(v_sub.data ->> 'specialty_slug', '') = ''
     or jsonb_typeof(v_sub.data -> 'locations') is distinct from 'array'
     or jsonb_array_length(v_sub.data -> 'locations') = 0 then
    raise exception 'incomplete_profile';
  end if;

  update public.doctor_submissions
  set status = 'submitted',
      consent_at = now(),
      consent_version = trim(p_consent_version),
      submitted_at = now(),
      updated_at = now()
  where id = v_sub.id;
end;
$$;

create or replace function public.set_my_listing_paused(p_paused boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.doctors
  set status = case when p_paused then 'hidden' else 'approved' end
  where owner_id = auth.uid() and status in ('approved', 'hidden');
end;
$$;

-- 6. ADMIN FUNCTIONS
create or replace function public.reject_submission(p_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'reason_required';
  end if;

  update public.doctor_submissions
  set status = 'rejected',
      review_note = trim(p_note),
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      updated_at = now()
  where id = p_id and status = 'submitted';
  if not found then
    raise exception 'not_reviewable';
  end if;
end;
$$;

create or replace function public.approve_submission(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  s public.doctor_submissions%rowtype;
  d jsonb;
  v_specialty int;
  v_doctor uuid;
  v_year int := extract(year from now())::int;
  v_since int;
  v_exp int;
  v_languages text[];
  v_conditions text[];
  loc jsonb;
  v_days text[];
  v_hospital uuid;
  v_loc_id uuid;
  v_kept uuid[] := '{}';
begin
  if not public.is_admin() then
    raise exception 'not_allowed';
  end if;

  select * into s from public.doctor_submissions where id = p_id for update;
  if not found or s.status <> 'submitted' then
    raise exception 'not_reviewable';
  end if;
  d := s.data;

  select id into v_specialty from public.specialties where slug = d ->> 'specialty_slug';
  if v_specialty is null then
    raise exception 'unknown_specialty';
  end if;
  if coalesce(d ->> 'full_name', '') = '' or coalesce(d ->> 'pmdc_number', '') = '' then
    raise exception 'missing_identity';
  end if;

  v_since := nullif(d ->> 'practising_since', '')::int;
  if v_since is not null and (v_since < 1950 or v_since > v_year) then
    raise exception 'invalid_year';
  end if;
  v_exp := case when v_since is null then null else v_year - v_since end;
  v_languages := array(select jsonb_array_elements_text(coalesce(d -> 'languages', '[]'::jsonb)));
  v_conditions := array(select jsonb_array_elements_text(coalesce(d -> 'conditions_treated', '[]'::jsonb)));

  if s.doctor_id is null then
    insert into public.doctors (
      owner_id, full_name, specialty_id, qualifications, years_experience,
      practising_since, bio, languages, gender, conditions_treated, pmdc_number,
      status, verified, is_sample, last_verified_at, verified_by, consent_at, consent_version
    ) values (
      s.owner_id, d ->> 'full_name', v_specialty, d ->> 'qualifications', v_exp,
      v_since, left(d ->> 'bio', 1000), v_languages, nullif(d ->> 'gender', ''),
      v_conditions, d ->> 'pmdc_number',
      'approved', true, false, now(), v_uid, s.consent_at, s.consent_version
    )
    returning id into v_doctor;
  else
    v_doctor := s.doctor_id;
    update public.doctors
    set full_name = d ->> 'full_name',
        specialty_id = v_specialty,
        qualifications = d ->> 'qualifications',
        years_experience = v_exp,
        practising_since = v_since,
        bio = left(d ->> 'bio', 1000),
        languages = v_languages,
        gender = nullif(d ->> 'gender', ''),
        conditions_treated = v_conditions,
        pmdc_number = d ->> 'pmdc_number',
        verified = true,
        last_verified_at = now(),
        verified_by = v_uid,
        consent_at = s.consent_at,
        consent_version = s.consent_version
    where id = v_doctor and owner_id = s.owner_id;
    if not found then
      raise exception 'doctor_owner_mismatch';
    end if;
  end if;

  for loc in
    select value from jsonb_array_elements(coalesce(d -> 'locations', '[]'::jsonb))
  loop
    v_days := array(select jsonb_array_elements_text(coalesce(loc -> 'days', '[]'::jsonb)));
    if cardinality(v_days) = 0
       or not (v_days <@ array['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) then
      raise exception 'invalid_days';
    end if;
    if coalesce((loc ->> 'fee_pkr')::int, 0) <= 0 then
      raise exception 'invalid_fee';
    end if;
    if (loc ->> 'start_time')::time >= (loc ->> 'end_time')::time then
      raise exception 'invalid_hours';
    end if;

    if coalesce(loc ->> 'hospital_id', '') <> '' then
      v_hospital := (loc ->> 'hospital_id')::uuid;
      if not exists (select 1 from public.hospitals where id = v_hospital) then
        raise exception 'unknown_hospital';
      end if;
    else
      if coalesce(loc #>> '{facility,name}', '') = ''
         or coalesce(loc #>> '{facility,area}', '') = '' then
        raise exception 'missing_facility';
      end if;
      insert into public.hospitals (name, area, address, phone, latitude, longitude, is_sample)
      values (
        loc #>> '{facility,name}',
        loc #>> '{facility,area}',
        loc #>> '{facility,address}',
        loc #>> '{facility,phone}',
        nullif(loc #>> '{facility,latitude}', '')::double precision,
        nullif(loc #>> '{facility,longitude}', '')::double precision,
        false
      )
      returning id into v_hospital;
    end if;

    v_loc_id := nullif(loc ->> 'id', '')::uuid;
    if v_loc_id is not null and exists (
      select 1 from public.practice_locations
      where id = v_loc_id and doctor_id = v_doctor
    ) then
      update public.practice_locations
      set hospital_id = v_hospital,
          fee_pkr = (loc ->> 'fee_pkr')::int,
          days = v_days,
          start_time = (loc ->> 'start_time')::time,
          end_time = (loc ->> 'end_time')::time,
          last_confirmed_at = now(),
          active = true
      where id = v_loc_id;
    else
      insert into public.practice_locations
        (doctor_id, hospital_id, fee_pkr, days, start_time, end_time, last_confirmed_at, active)
      values (
        v_doctor, v_hospital, (loc ->> 'fee_pkr')::int, v_days,
        (loc ->> 'start_time')::time, (loc ->> 'end_time')::time, now(), true
      )
      returning id into v_loc_id;
    end if;

    v_kept := array_append(v_kept, v_loc_id);
  end loop;

  -- locations the doctor removed are deactivated, never deleted (appointments reference them)
  update public.practice_locations
  set active = false
  where doctor_id = v_doctor and not (id = any (v_kept));

  update public.doctor_submissions
  set status = 'approved',
      doctor_id = v_doctor,
      reviewed_at = now(),
      reviewed_by = v_uid,
      updated_at = now()
  where id = p_id;

  return v_doctor;
end;
$$;

revoke execute on function public.save_submission_draft(jsonb) from public, anon;
grant execute on function public.save_submission_draft(jsonb) to authenticated;
revoke execute on function public.submit_submission(text) from public, anon;
grant execute on function public.submit_submission(text) to authenticated;
revoke execute on function public.set_my_listing_paused(boolean) from public, anon;
grant execute on function public.set_my_listing_paused(boolean) to authenticated;
revoke execute on function public.reject_submission(uuid, text) from public, anon;
grant execute on function public.reject_submission(uuid, text) to authenticated;
revoke execute on function public.approve_submission(uuid) from public, anon;
grant execute on function public.approve_submission(uuid) to authenticated;

-- 7. BOOKING: only approved doctors at active locations can receive requests
create or replace function public.request_appointment(p_location uuid, p_starts_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_loc public.practice_locations%rowtype;
  v_local timestamp;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_loc from public.practice_locations where id = p_location and active;
  if not found or not exists (
    select 1 from public.doctors d
    where d.id = v_loc.doctor_id and d.status = 'approved'
  ) then
    raise exception 'unknown_location';
  end if;

  if p_starts_at <= now() or p_starts_at > now() + interval '30 days' then
    raise exception 'outside_booking_window';
  end if;

  v_local := p_starts_at at time zone 'Asia/Karachi';

  if extract(second from v_local) <> 0
     or extract(minute from v_local)::int not in (0, 30) then
    raise exception 'bad_slot_alignment';
  end if;

  if not (to_char(v_local, 'Dy') = any (v_loc.days)) then
    raise exception 'doctor_not_available_that_day';
  end if;

  if v_local::time < v_loc.start_time
     or v_local::time + interval '30 minutes' > v_loc.end_time then
    raise exception 'outside_working_hours';
  end if;

  insert into public.appointments (patient_id, practice_location_id, starts_at)
  values (v_uid, p_location, p_starts_at)
  returning id into v_id;

  return v_id;
end;
$$;

-- 8. PRIVATE STORAGE for verification documents (registration certificate photos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'doctor-documents', 'doctor-documents', false, 5242880,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do nothing;

-- files live under a folder named after the doctor's user id
create policy "doctors upload own documents"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "doctors and admins read documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'doctor-documents'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

create policy "doctors delete own documents"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'doctor-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );