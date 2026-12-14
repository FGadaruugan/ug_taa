-- Ug Taa V2: Profile statistics + global leaderboard.
-- Үүнийг Supabase Dashboard > SQL Editor дээр schema.sql-ийг ажиллуулсны ДАРАА нэг удаа ажиллуулна.

begin;

create table if not exists public.ug_player_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  games_played integer not null default 0 check (games_played >= 0),
  games_won integer not null default 0 check (games_won >= 0),
  games_lost integer not null default 0 check (games_lost >= 0),
  total_guesses integer not null default 0 check (total_guesses >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  last_played_date date,
  updated_at timestamptz not null default now()
);

alter table public.ug_player_stats enable row level security;
revoke all on public.ug_player_stats from anon, authenticated;

-- Өдөр тутмын тоглолт WIN эсвэл LOSE болж дуусах үед статистикийг сервер дээр бүртгэнэ.
create or replace function public.ug_track_completed_game()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status <> 'playing' or new.status not in ('win', 'lose') then
    return new;
  end if;

  insert into public.ug_player_stats (user_id)
  values (new.user_id)
  on conflict (user_id) do nothing;

  update public.ug_player_stats as s
  set
    games_played = s.games_played + 1,
    games_won = s.games_won + case when new.status = 'win' then 1 else 0 end,
    games_lost = s.games_lost + case when new.status = 'lose' then 1 else 0 end,
    total_guesses = s.total_guesses + coalesce(cardinality(new.guesses), 0),
    current_streak = case
      when new.status = 'win' then
        case
          when s.last_played_date = new.puzzle_date - 1 then s.current_streak + 1
          else 1
        end
      else 0
    end,
    best_streak = greatest(
      s.best_streak,
      case
        when new.status = 'win' then
          case
            when s.last_played_date = new.puzzle_date - 1 then s.current_streak + 1
            else 1
          end
        else 0
      end
    ),
    last_played_date = greatest(coalesce(s.last_played_date, new.puzzle_date), new.puzzle_date),
    updated_at = now()
  where s.user_id = new.user_id;

  return new;
end;
$$;

drop trigger if exists ug_track_completed_game on public.ug_daily_attempts;

create trigger ug_track_completed_game
after update of status on public.ug_daily_attempts
for each row
when (old.status = 'playing' and new.status in ('win', 'lose'))
execute function public.ug_track_completed_game();

-- Нэвтэрсэн тоглогч зөвхөн өөрийн статистикийг уншина.
create or replace function public.ug_get_my_stats()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  result jsonb;
begin
  if uid is null then
    raise exception 'Нэвтэрнэ үү';
  end if;

  select jsonb_build_object(
    'games_played', coalesce(s.games_played, 0),
    'games_won', coalesce(s.games_won, 0),
    'games_lost', coalesce(s.games_lost, 0),
    'total_guesses', coalesce(s.total_guesses, 0),
    'current_streak', case
      when s.last_played_date >= today - 1 then coalesce(s.current_streak, 0)
      else 0
    end,
    'best_streak', coalesce(s.best_streak, 0),
    'last_played_date', s.last_played_date,
    'win_rate', case
      when coalesce(s.games_played, 0) = 0 then 0
      else round(s.games_won::numeric * 100 / s.games_played, 1)
    end
  )
  into result
  from (select uid as user_id) as me
  left join public.ug_player_stats as s on s.user_id = me.user_id;

  return result;
end;
$$;

-- Global leaderboard. Имэйл болон auth-ийн бусад хувийн талбарыг буцаахгүй.
create or replace function public.ug_get_leaderboard(p_limit integer default 50)
returns jsonb
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(
    jsonb_agg(to_jsonb(r) order by r.rank),
    '[]'::jsonb
  )
  from (
    select
      row_number() over (
        order by
          s.games_won desc,
          s.best_streak desc,
          (s.games_won::numeric / nullif(s.games_played, 0)) desc,
          s.games_played desc
      ) as rank,
      coalesce(
        nullif(u.raw_user_meta_data ->> 'full_name', ''),
        nullif(u.raw_user_meta_data ->> 'name', ''),
        nullif(u.raw_user_meta_data ->> 'preferred_username', ''),
        'Тоглогч'
      ) as display_name,
      coalesce(
        nullif(u.raw_user_meta_data ->> 'avatar_url', ''),
        nullif(u.raw_user_meta_data ->> 'picture', '')
      ) as avatar_url,
      s.games_played,
      s.games_won,
      s.games_lost,
      s.best_streak,
      round(s.games_won::numeric * 100 / nullif(s.games_played, 0), 1) as win_rate
    from public.ug_player_stats as s
    join auth.users as u on u.id = s.user_id
    where s.games_played > 0
    order by
      s.games_won desc,
      s.best_streak desc,
      (s.games_won::numeric / nullif(s.games_played, 0)) desc,
      s.games_played desc
    limit greatest(1, least(coalesce(p_limit, 50), 100))
  ) as r;
$$;

revoke all on function public.ug_track_completed_game() from public;
revoke all on function public.ug_get_my_stats() from public;
revoke all on function public.ug_get_leaderboard(integer) from public;

grant execute on function public.ug_get_my_stats() to authenticated;
grant execute on function public.ug_get_leaderboard(integer) to authenticated;

commit;
