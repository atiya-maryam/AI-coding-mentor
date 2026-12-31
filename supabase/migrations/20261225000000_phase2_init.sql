-- Phase 2: profiles, chat history, learning progress, attempts and mistakes.
-- Every table is owner-only through Row Level Security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  language text not null default 'JavaScript' check (char_length(language) between 1 and 40),
  skill_level text not null default 'beginner'
    check (skill_level in ('beginner', 'intermediate', 'advanced')),
  explain_in text not null default 'auto'
    check (explain_in in ('auto', 'english', 'roman-urdu', 'urdu')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  language text not null check (char_length(language) between 1 and 40),
  goal text not null check (goal in ('concept', 'debug', 'project', 'interview')),
  profile jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index chat_sessions_user_updated on public.chat_sessions (user_id, updated_at desc);

create table public.chat_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'mentor')),
  content text not null check (char_length(content) between 1 and 16000),
  code_snippet text check (char_length(code_snippet) <= 12000),
  created_at timestamptz not null default now()
);
create index chat_messages_session on public.chat_messages (session_id, id);

create table public.exercise_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id text not null check (char_length(exercise_id) <= 40),
  topic text not null check (char_length(topic) <= 40),
  passed boolean not null,
  passed_cases smallint not null check (passed_cases >= 0),
  total_cases smallint not null check (total_cases > 0),
  created_at timestamptz not null default now()
);
create index exercise_attempts_user_time on public.exercise_attempts (user_id, created_at desc);

create table public.learning_progress (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id text not null check (char_length(exercise_id) <= 40),
  solved_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);

create table public.mistakes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id text not null check (char_length(exercise_id) <= 40),
  topic text not null check (char_length(topic) <= 40),
  input text check (char_length(input) <= 500),
  expected text check (char_length(expected) <= 500),
  actual text check (char_length(actual) <= 500),
  error text check (char_length(error) <= 500),
  created_at timestamptz not null default now()
);
create index mistakes_user_time on public.mistakes (user_id, created_at desc);

-- Messages must belong to a session owned by the same user.
create function public.chat_message_owner_matches() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (
    select 1 from public.chat_sessions s where s.id = new.session_id and s.user_id = new.user_id
  ) then
    raise exception 'chat session not found';
  end if;
  update public.chat_sessions set updated_at = now() where id = new.session_id;
  return new;
end;
$$;
create trigger chat_messages_owner before insert on public.chat_messages
  for each row execute function public.chat_message_owner_matches();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Create a profile row for every new account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 60)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.exercise_attempts enable row level security;
alter table public.learning_progress enable row level security;
alter table public.mistakes enable row level security;

create policy "profiles: owner reads" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: owner updates" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles: owner inserts" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

create policy "chat_sessions: owner all" on public.chat_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "chat_messages: owner reads" on public.chat_messages
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "chat_messages: owner inserts" on public.chat_messages
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "chat_messages: owner deletes" on public.chat_messages
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "exercise_attempts: owner reads" on public.exercise_attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "exercise_attempts: owner inserts" on public.exercise_attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "learning_progress: owner reads" on public.learning_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "learning_progress: owner inserts" on public.learning_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "mistakes: owner reads" on public.mistakes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "mistakes: owner inserts" on public.mistakes
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on all tables in schema public from anon;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.chat_sessions to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
grant select, insert on public.exercise_attempts, public.learning_progress, public.mistakes
  to authenticated;
