-- 001_schema_and_seed.sql
-- Day 2: directory tables, security rules, and fictional sample data for Islamabad.
-- Already applied to the live project. Use this file only to rebuild a fresh database.
-- Running it twice causes "duplicate key" errors.

-- TABLES
create table specialties (
  id serial primary key,
  name text not null unique,
  slug text not null unique
);

create table hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default 'Islamabad',
  area text not null,
  address text,
  latitude double precision,
  longitude double precision,
  phone text,
  is_sample boolean not null default false
);

create table doctors (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  specialty_id int not null references specialties(id),
  qualifications text,
  years_experience int,
  bio text,
  verified boolean not null default false,
  is_sample boolean not null default false
);

create table practice_locations (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references doctors(id) on delete cascade,
  hospital_id uuid not null references hospitals(id) on delete cascade,
  fee_pkr int not null,
  days text[] not null,
  start_time time not null,
  end_time time not null
);

create index on doctors (specialty_id);
create index on practice_locations (doctor_id);
create index on practice_locations (hospital_id);

-- SECURITY: anyone can read the directory, nobody can write from the browser
alter table specialties enable row level security;
alter table hospitals enable row level security;
alter table doctors enable row level security;
alter table practice_locations enable row level security;

create policy "public read" on specialties for select using (true);
create policy "public read" on hospitals for select using (true);
create policy "public read" on doctors for select using (true);
create policy "public read" on practice_locations for select using (true);

-- SAMPLE DATA (fictional)
insert into specialties (name, slug) values
 ('General Physician','general-physician'),
 ('Pediatrics','pediatrics'),
 ('Cardiology','cardiology'),
 ('ENT','ent'),
 ('Dermatology','dermatology'),
 ('Gynecology & Obstetrics','gynecology'),
 ('Orthopedics','orthopedics'),
 ('Neurology','neurology'),
 ('Gastroenterology','gastroenterology'),
 ('Psychiatry','psychiatry'),
 ('Ophthalmology','ophthalmology'),
 ('Urology','urology'),
 ('Pulmonology','pulmonology'),
 ('Dentistry','dentistry');

insert into hospitals (name, area, address, latitude, longitude, phone, is_sample) values
 ('Margalla Care Hospital (Sample)','F-8','F-8 Markaz, Islamabad',33.7100,73.0370,'051-0000001',true),
 ('Capital City Medical Centre (Sample)','G-10','G-10 Markaz, Islamabad',33.6770,73.0150,'051-0000002',true),
 ('Blue Area Specialty Clinic (Sample)','Blue Area','Jinnah Avenue, Blue Area, Islamabad',33.7075,73.0551,'051-0000003',true),
 ('Serene Valley Hospital (Sample)','F-10','F-10 Markaz, Islamabad',33.6967,73.0111,'051-0000004',true),
 ('Green Crescent Health Complex (Sample)','I-8','I-8 Markaz, Islamabad',33.6680,73.0750,'051-0000005',true);

insert into doctors (full_name, specialty_id, qualifications, years_experience, bio, is_sample)
select v.n, s.id, v.q, v.y, v.b, true
from (values
 ('Dr. Sample Hamza Raza','general-physician','MBBS, FCPS',12,'Sample profile. Family and internal medicine.'),
 ('Dr. Sample Sana Malik','general-physician','MBBS, MRCGP',9,'Sample profile. Primary care.'),
 ('Dr. Sample Bilal Ahmed','pediatrics','MBBS, FCPS (Pediatrics)',14,'Sample profile. Child health.'),
 ('Dr. Sample Maryam Khan','pediatrics','MBBS, DCH',8,'Sample profile. Newborn and child care.'),
 ('Dr. Sample Usman Tariq','cardiology','MBBS, FCPS (Cardiology)',18,'Sample profile. Heart disease.'),
 ('Dr. Sample Hina Farooq','cardiology','MBBS, MRCP',11,'Sample profile. Preventive cardiology.'),
 ('Dr. Sample Adeel Shah','ent','MBBS, FCPS (ENT)',13,'Sample profile. Ear, nose and throat.'),
 ('Dr. Sample Rabia Aslam','dermatology','MBBS, FCPS (Dermatology)',10,'Sample profile. Skin and hair.'),
 ('Dr. Sample Nida Iqbal','gynecology','MBBS, FCPS (Gynecology)',15,'Sample profile. Women''s health.'),
 ('Dr. Sample Faisal Mehmood','orthopedics','MBBS, FCPS (Orthopedics)',16,'Sample profile. Bones and joints.'),
 ('Dr. Sample Zainab Hussain','neurology','MBBS, FCPS (Neurology)',12,'Sample profile. Nervous system.'),
 ('Dr. Sample Kamran Yousaf','gastroenterology','MBBS, FCPS (Gastroenterology)',14,'Sample profile. Digestive health.'),
 ('Dr. Sample Ayesha Noor','psychiatry','MBBS, FCPS (Psychiatry)',9,'Sample profile. Mental health.'),
 ('Dr. Sample Hassan Javed','ophthalmology','MBBS, FCPS (Ophthalmology)',11,'Sample profile. Eye care.'),
 ('Dr. Sample Imran Siddiqui','urology','MBBS, FCPS (Urology)',17,'Sample profile. Urinary tract.'),
 ('Dr. Sample Saira Butt','pulmonology','MBBS, FCPS (Pulmonology)',10,'Sample profile. Lungs and breathing.'),
 ('Dr. Sample Talha Rehman','dentistry','BDS, FCPS (Dentistry)',8,'Sample profile. Dental care.')
) as v(n, slug, q, y, b)
join specialties s on s.slug = v.slug;

insert into practice_locations (doctor_id, hospital_id, fee_pkr, days, start_time, end_time)
select d.id, h.id, v.fee, v.days, v.st::time, v.et::time
from (values
 ('Dr. Sample Hamza Raza','Margalla Care Hospital (Sample)',2000,array['Mon','Tue','Wed','Thu','Fri'],'09:00','13:00'),
 ('Dr. Sample Sana Malik','Green Crescent Health Complex (Sample)',1500,array['Mon','Wed','Fri','Sat'],'16:00','20:00'),
 ('Dr. Sample Bilal Ahmed','Margalla Care Hospital (Sample)',2500,array['Mon','Tue','Thu'],'17:00','20:00'),
 ('Dr. Sample Maryam Khan','Serene Valley Hospital (Sample)',2000,array['Tue','Thu','Sat'],'10:00','14:00'),
 ('Dr. Sample Usman Tariq','Capital City Medical Centre (Sample)',4000,array['Mon','Wed','Fri'],'15:00','19:00'),
 ('Dr. Sample Usman Tariq','Blue Area Specialty Clinic (Sample)',4500,array['Tue','Thu'],'11:00','14:00'),
 ('Dr. Sample Hina Farooq','Serene Valley Hospital (Sample)',3500,array['Mon','Tue','Wed'],'16:00','19:00'),
 ('Dr. Sample Adeel Shah','Blue Area Specialty Clinic (Sample)',3000,array['Mon','Wed','Thu','Sat'],'17:00','20:00'),
 ('Dr. Sample Rabia Aslam','Margalla Care Hospital (Sample)',3000,array['Tue','Thu','Sat'],'15:00','19:00'),
 ('Dr. Sample Nida Iqbal','Capital City Medical Centre (Sample)',3500,array['Mon','Tue','Thu','Fri'],'10:00','14:00'),
 ('Dr. Sample Faisal Mehmood','Capital City Medical Centre (Sample)',4000,array['Wed','Fri','Sat'],'16:00','20:00'),
 ('Dr. Sample Zainab Hussain','Blue Area Specialty Clinic (Sample)',4500,array['Mon','Wed'],'14:00','18:00'),
 ('Dr. Sample Kamran Yousaf','Serene Valley Hospital (Sample)',3500,array['Tue','Thu','Fri'],'11:00','15:00'),
 ('Dr. Sample Ayesha Noor','Green Crescent Health Complex (Sample)',3000,array['Mon','Thu','Sat'],'12:00','16:00'),
 ('Dr. Sample Hassan Javed','Green Crescent Health Complex (Sample)',2500,array['Tue','Wed','Fri'],'09:00','13:00'),
 ('Dr. Sample Imran Siddiqui','Margalla Care Hospital (Sample)',4000,array['Mon','Wed','Fri'],'17:00','20:00'),
 ('Dr. Sample Saira Butt','Serene Valley Hospital (Sample)',3000,array['Tue','Thu','Sat'],'16:00','19:00'),
 ('Dr. Sample Talha Rehman','Green Crescent Health Complex (Sample)',2000,array['Mon','Tue','Wed','Thu','Fri'],'15:00','20:00')
) as v(dn, hn, fee, days, st, et)
join doctors d on d.full_name = v.dn
join hospitals h on h.name = v.hn;