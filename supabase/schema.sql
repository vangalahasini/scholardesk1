-- ScholarDesk Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this script in the Supabase Dashboard -> SQL Editor.

-- 1. Student Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  student_name text not null default 'Student',
  semester_label text not null default 'Current Term',
  major text not null default '',
  academic_year text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = user_id and auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = user_id and auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = user_id and auth.uid() = id)
  with check (auth.uid() = user_id and auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = user_id and auth.uid() = id);

-- Automatically create a profile row whenever a new student signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, user_id, email, student_name, semester_label)
  values (
    new.id,
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data->>'student_name'), ''), split_part(coalesce(new.email, 'Student'), '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data->>'semester_label'), ''), 'Current Term')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Courses
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  name text not null,
  instructor text not null default 'TBA',
  credits integer not null default 3 check (credits >= 1 and credits <= 12),
  accent_hex text not null default '#2563EB',
  created_at timestamptz not null default now()
);

create index if not exists idx_courses_user_id on public.courses(user_id);
alter table public.courses enable row level security;

drop policy if exists "courses_select_own" on public.courses;
create policy "courses_select_own"
  on public.courses for select
  using (auth.uid() = user_id);

drop policy if exists "courses_insert_own" on public.courses;
create policy "courses_insert_own"
  on public.courses for insert
  with check (auth.uid() = user_id);

drop policy if exists "courses_update_own" on public.courses;
create policy "courses_update_own"
  on public.courses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "courses_delete_own" on public.courses;
create policy "courses_delete_own"
  on public.courses for delete
  using (auth.uid() = user_id);

-- 3. Weekly Timetable Entries
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  day text not null check (day in ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat')),
  start_time text not null,
  end_time text not null,
  room text not null default 'TBA',
  session_type text not null check (session_type in ('Lecture', 'Lab', 'Tutorial', 'Seminar')),
  created_at timestamptz not null default now()
);

create index if not exists idx_timetable_user_id on public.timetable_entries(user_id);
alter table public.timetable_entries enable row level security;

drop policy if exists "timetable_select_own" on public.timetable_entries;
create policy "timetable_select_own"
  on public.timetable_entries for select
  using (auth.uid() = user_id);

drop policy if exists "timetable_insert_own" on public.timetable_entries;
create policy "timetable_insert_own"
  on public.timetable_entries for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "timetable_update_own" on public.timetable_entries;
create policy "timetable_update_own"
  on public.timetable_entries for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "timetable_delete_own" on public.timetable_entries;
create policy "timetable_delete_own"
  on public.timetable_entries for delete
  using (auth.uid() = user_id);

-- 4. Assignments & Notes
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  notes text not null default '',
  due_date text not null,
  due_time text not null default '23:59',
  priority text not null default 'Medium' check (priority in ('High', 'Medium', 'Low')),
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_assignments_user_id on public.assignments(user_id);
alter table public.assignments enable row level security;

drop policy if exists "assignments_select_own" on public.assignments;
create policy "assignments_select_own"
  on public.assignments for select
  using (auth.uid() = user_id);

drop policy if exists "assignments_insert_own" on public.assignments;
create policy "assignments_insert_own"
  on public.assignments for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "assignments_update_own" on public.assignments;
create policy "assignments_update_own"
  on public.assignments for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "assignments_delete_own" on public.assignments;
create policy "assignments_delete_own"
  on public.assignments for delete
  using (auth.uid() = user_id);

-- 5. Exam Schedules & Revision Topics
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  exam_date text not null,
  exam_time text not null default '09:30',
  duration_minutes integer not null default 120 check (duration_minutes >= 1 and duration_minutes <= 600),
  room text not null default 'TBA',
  topics jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_exams_user_id on public.exams(user_id);
alter table public.exams enable row level security;

drop policy if exists "exams_select_own" on public.exams;
create policy "exams_select_own"
  on public.exams for select
  using (auth.uid() = user_id);

drop policy if exists "exams_insert_own" on public.exams;
create policy "exams_insert_own"
  on public.exams for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "exams_update_own" on public.exams;
create policy "exams_update_own"
  on public.exams for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "exams_delete_own" on public.exams;
create policy "exams_delete_own"
  on public.exams for delete
  using (auth.uid() = user_id);

-- 6. Attendance Records
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  attended integer not null default 0 check (attended >= 0),
  total integer not null default 0,
  target_percent integer not null default 75 check (target_percent >= 1 and target_percent <= 100),
  updated_at timestamptz not null default now(),
  constraint attendance_total_gte_attended check (total >= attended),
  unique (user_id, course_id)
);

create index if not exists idx_attendance_user_id on public.attendance_records(user_id);
alter table public.attendance_records enable row level security;

drop policy if exists "attendance_select_own" on public.attendance_records;
create policy "attendance_select_own"
  on public.attendance_records for select
  using (auth.uid() = user_id);

drop policy if exists "attendance_insert_own" on public.attendance_records;
create policy "attendance_insert_own"
  on public.attendance_records for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "attendance_update_own" on public.attendance_records;
create policy "attendance_update_own"
  on public.attendance_records for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.courses c
      where c.id = course_id and c.user_id = auth.uid()
    )
  );

drop policy if exists "attendance_delete_own" on public.attendance_records;
create policy "attendance_delete_own"
  on public.attendance_records for delete
  using (auth.uid() = user_id);

-- 7. Reminders
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  remind_at text not null,
  category text not null default 'Study' check (category in ('Study', 'Submission', 'Exam Prep', 'Admin')),
  completed boolean not null default false,
  notified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_reminders_user_id on public.reminders(user_id);
alter table public.reminders enable row level security;

drop policy if exists "reminders_select_own" on public.reminders;
create policy "reminders_select_own"
  on public.reminders for select
  using (auth.uid() = user_id);

drop policy if exists "reminders_insert_own" on public.reminders;
create policy "reminders_insert_own"
  on public.reminders for insert
  with check (
    auth.uid() = user_id
    and (
      course_id is null
      or exists (
        select 1 from public.courses c
        where c.id = course_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "reminders_update_own" on public.reminders;
create policy "reminders_update_own"
  on public.reminders for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      course_id is null
      or exists (
        select 1 from public.courses c
        where c.id = course_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "reminders_delete_own" on public.reminders;
create policy "reminders_delete_own"
  on public.reminders for delete
  using (auth.uid() = user_id);
