-- Amanda Daily: tabelas próprias (prefixo daily_), separadas da Wish List.
-- Cada linha pertence a um usuário (user_id) e o RLS só deixa o dono ver/alterar.

create table if not exists public.daily_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  timezone text not null default 'America/Cuiaba',
  week_start smallint not null default 1 check (week_start in (0,1)),
  reminders boolean not null default false,
  setup_done boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  icon text not null default 'sparkle' check (char_length(icon) <= 30),
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category_id uuid references public.daily_categories(id) on delete set null,
  time time,
  notes text check (char_length(notes) <= 2000),
  start_date date not null,
  end_date date,
  repeat text not null default 'none' check (repeat in ('none','daily','weekly')),
  weekdays smallint[] not null default '{}',
  status text not null default 'active' check (status in ('active','paused')),
  pauses jsonb not null default '[]'::jsonb,
  reminder_min integer check (reminder_min between 0 and 1440),
  sort double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (repeat <> 'weekly' or cardinality(weekdays) > 0)
);

create table if not exists public.daily_occurrences (
  task_id uuid not null references public.daily_tasks(id) on delete cascade,
  date date not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  done boolean not null default false,
  done_at timestamptz,
  skipped boolean not null default false,
  title text check (char_length(title) between 1 and 200),
  time time,
  notes text check (char_length(notes) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (task_id, date)
);

create index if not exists daily_categories_user on public.daily_categories(user_id);
create index if not exists daily_tasks_user on public.daily_tasks(user_id);
create index if not exists daily_tasks_cat on public.daily_tasks(category_id);
create index if not exists daily_occ_user_date on public.daily_occurrences(user_id, date);

alter table public.daily_prefs enable row level security;
alter table public.daily_categories enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.daily_occurrences enable row level security;

do $$ begin
  create policy daily_prefs_owner on public.daily_prefs for all to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy daily_categories_owner on public.daily_categories for all to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy daily_tasks_owner on public.daily_tasks for all to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
exception when duplicate_object then null; end $$;
do $$ begin
  create policy daily_occurrences_owner on public.daily_occurrences for all to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
exception when duplicate_object then null; end $$;

-- a tarefa/categoria referenciada precisa ser do mesmo usuário
create or replace function public.daily_check_owner() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_table_name = 'daily_tasks' then
    if new.category_id is not null and not exists (select 1 from public.daily_categories c where c.id = new.category_id and c.user_id = new.user_id) then
      raise exception 'categoria inválida';
    end if;
  elsif tg_table_name = 'daily_occurrences' then
    if not exists (select 1 from public.daily_tasks t where t.id = new.task_id and t.user_id = new.user_id) then
      raise exception 'tarefa inválida';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

do $$ begin
  create trigger daily_tasks_owner_chk before insert or update on public.daily_tasks
    for each row execute function public.daily_check_owner();
exception when duplicate_object then null; end $$;
do $$ begin
  create trigger daily_occ_owner_chk before insert or update on public.daily_occurrences
    for each row execute function public.daily_check_owner();
exception when duplicate_object then null; end $$;

revoke all on public.daily_prefs, public.daily_categories, public.daily_tasks, public.daily_occurrences from anon;
grant select, insert, update, delete on public.daily_prefs, public.daily_categories, public.daily_tasks, public.daily_occurrences to authenticated;
