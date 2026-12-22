create policy "owners read own locations"
  on public.practice_locations for select to authenticated
  using (
    exists (
      select 1 from public.doctors d
      where d.id = practice_locations.doctor_id
        and d.owner_id = (select auth.uid())
    )
  );