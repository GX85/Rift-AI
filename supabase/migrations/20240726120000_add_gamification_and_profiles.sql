-- Таблица для хранения расширенных данных профилей пользователей
create table public.profiles (
  id uuid not null references auth.users on delete cascade,
  xp integer not null default 0,
  level integer not null default 1,
  has_seen_onboarding boolean not null default false,
  updated_at timestamp with time zone,

  primary key (id)
);

comment on table public.profiles is 'Extended user profiles with gamification and app state.';
comment on column public.profiles.xp is 'Experience points.';
comment on column public.profiles.level is 'User level.';
comment on column public.profiles.has_seen_onboarding is 'Flag to show welcome modal only once.';

-- Включаем RLS
alter table public.profiles enable row level security;

-- Политики доступа к профилям
create policy "Users can view their own profile."
  on public.profiles for select
  using ( auth.uid() = id );

create policy "Users can update their own profile."
  on public.profiles for update
  using ( auth.uid() = id );

-- Функция-триггер для создания профиля нового пользователя
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$;

-- Триггер, который вызывается после регистрации нового пользователя
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Функция для добавления XP и расчёта уровня
create or replace function public.add_xp(amount int)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  current_xp int;
  current_level int;
  new_xp int;
  new_level int;
  xp_for_next_level int;
  user_id uuid := auth.uid();
begin
  select xp, level into current_xp, current_level from public.profiles where id = user_id;
  if not found then return; end if;

  new_xp := current_xp + amount;
  xp_for_next_level := (current_level * (current_level + 1) / 2) * 100;
  new_level := current_level;

  while new_xp >= xp_for_next_level loop
    new_level := new_level + 1;
    xp_for_next_level := (new_level * (new_level + 1) / 2) * 100;
  end loop;

  update public.profiles set xp = new_xp, level = new_level, updated_at = now() where id = user_id;
end;
$$;

comment on function public.add_xp(int) is 'Adds experience points to the current user and handles level ups.';