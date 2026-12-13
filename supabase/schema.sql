-- Supabase SQL Editor дээр бүхэлд нь ажиллуулна.
create table if not exists public.ug_daily_puzzles (
  puzzle_date date primary key,
  secret_word text not null check (char_length(secret_word) = 5)
);

create table if not exists public.ug_daily_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_date date not null,
  guesses text[] not null default '{}',
  feedback jsonb not null default '[]'::jsonb,
  status text not null default 'playing' check (status in ('playing','win','lose')),
  primary key (user_id, puzzle_date)
);

alter table public.ug_daily_puzzles enable row level security;
alter table public.ug_daily_attempts enable row level security;
revoke all on public.ug_daily_puzzles from anon, authenticated;
revoke all on public.ug_daily_attempts from anon, authenticated;

create or replace function public.ug_get_today_game()
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  a public.ug_daily_attempts%rowtype;
  hist jsonb;
begin
  if uid is null then raise exception 'Нэвтэрнэ үү'; end if;
  insert into public.ug_daily_attempts(user_id,puzzle_date)
  values(uid,today) on conflict do nothing;
  select * into a from public.ug_daily_attempts
  where user_id=uid and puzzle_date=today;
  select coalesce(jsonb_agg(jsonb_build_object('puzzle_date',puzzle_date,'status',status) order by puzzle_date desc),'[]'::jsonb)
  into hist from public.ug_daily_attempts where user_id=uid and puzzle_date < today;
  return jsonb_build_object('guesses',a.guesses,'feedback',a.feedback,'status',a.status,'history',hist);
end $$;

create or replace function public.ug_submit_guess(p_guess text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  secret text;
  a public.ug_daily_attempts%rowtype;
  marks jsonb := '[]'::jsonb;
  row_marks jsonb := '[]'::jsonb;
  i integer;
  letter text;
  result_status text;
  hist jsonb;
begin
  if uid is null then raise exception 'Нэвтэрнэ үү'; end if;
  if char_length(p_guess) <> 5 then raise exception '5 үсэгтэй үг оруулна уу'; end if;
  select secret_word into secret from public.ug_daily_puzzles where puzzle_date=today;
  if secret is null then raise exception 'Өнөөдрийн үг хараахан тохируулагдаагүй байна'; end if;
  insert into public.ug_daily_attempts(user_id,puzzle_date) values(uid,today) on conflict do nothing;
  select * into a from public.ug_daily_attempts where user_id=uid and puzzle_date=today for update;
  if a.status <> 'playing' then raise exception 'Өнөөдрийн тоглолт дууссан'; end if;
  if cardinality(a.guesses) >= 6 then raise exception '6 оролдлого дууссан'; end if;

  for i in 1..5 loop
    letter := substring(p_guess from i for 1);
    if letter = substring(secret from i for 1) then
      row_marks := row_marks || jsonb_build_array('exact');
    elsif position(letter in secret) > 0 then
      row_marks := row_marks || jsonb_build_array('present');
    else
      row_marks := row_marks || jsonb_build_array('absent');
    end if;
  end loop;

  a.guesses := array_append(a.guesses, lower(p_guess));
  a.feedback := a.feedback || jsonb_build_array(row_marks);
  if lower(p_guess)=lower(secret) then
    result_status := 'win';
  elsif cardinality(a.guesses)>=6 then
    result_status := 'lose';
  else
    result_status := 'playing';
  end if;
  update public.ug_daily_attempts set guesses=a.guesses,feedback=a.feedback,status=result_status
  where user_id=uid and puzzle_date=today;
  select coalesce(jsonb_agg(jsonb_build_object('puzzle_date',puzzle_date,'status',status) order by puzzle_date desc),'[]'::jsonb)
  into hist from public.ug_daily_attempts where user_id=uid and puzzle_date < today;
  return jsonb_build_object('guesses',a.guesses,'feedback',a.feedback,'status',result_status,'history',hist);
end $$;

revoke all on function public.ug_get_today_game() from public;
revoke all on function public.ug_submit_guess(text) from public;
grant execute on function public.ug_get_today_game() to authenticated;
grant execute on function public.ug_submit_guess(text) to authenticated;

-- Админ өдөр бүрийн үгийг SQL Editor-оос ингэж тохируулна:
-- insert into public.ug_daily_puzzles(puzzle_date,secret_word)
-- values ((now() at time zone 'Asia/Ulaanbaatar')::date, 'бороо')
-- on conflict (puzzle_date) do update set secret_word=excluded.secret_word;
