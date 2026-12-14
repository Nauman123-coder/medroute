-- PROFILES: one row per login, created automatically at signup
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'patient' check (role in ('patient', 'doctor', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- (select auth.uid()) lets Postgres evaluate the id once per query
create policy "users read own profile"
  on public.profiles for select
  using ((select auth.uid()) = id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- role is never taken from user-supplied data
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- APPOINTMENTS
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  practice_location_id uuid not null references public.practice_locations(id) on delete cascade,
  starts_at timestamptz not null,
  status text not null default 'requested'
    check (status in ('requested', 'confirmed', 'rejected', 'cancelled')),
  created_at timestamptz not null default now()
);

create index on public.appointments (patient_id);

-- one active appointment per doctor, hospital, and time
create unique index appointments_one_active_per_slot
  on public.appointments (practice_location_id, starts_at)
  where status in ('requested', 'confirmed');

alter table public.appointments enable row level security;

create policy "patients read own appointments"
  on public.appointments for select
  using ((select auth.uid()) = patient_id);

-- a patient may only change their own active appointment, and only to cancel it
create policy "patients cancel own appointments"
  on public.appointments for update
  using ((select auth.uid()) = patient_id and status in ('requested', 'confirmed'))
  with check ((select auth.uid()) = patient_id and status = 'cancelled');

-- no insert policy on purpose: appointments are created only by request_appointment()

-- BOOKING FUNCTION: all business rules are enforced here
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

  select * into v_loc from public.practice_locations where id = p_location;
  if not found then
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

revoke execute on function public.request_appointment(uuid, timestamptz) from public, anon;
grant execute on function public.request_appointment(uuid, timestamptz) to authenticated;

-- TAKEN SLOTS: exposes only booked times, never patient data
create or replace function public.taken_slots(p_location uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.starts_at
  from public.appointments a
  where a.practice_location_id = p_location
    and a.status in ('requested', 'confirmed')
    and a.starts_at >= p_from
    and a.starts_at < p_to;
$$;

revoke execute on function public.taken_slots(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.taken_slots(uuid, timestamptz, timestamptz) to authenticated;