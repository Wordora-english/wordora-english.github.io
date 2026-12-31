-- =====================================================================
--  WORDORA — 🎁 Yeni il hədiyyələri (ideya müsabiqəsinin 3 qalib ideyası)
--   1) 🗺️ Wordora xəritəsi   2) 🎬 Film ilə shadowing   3) 🏅 Aylıq olimpiada
--  38-bank, 48-ideas, 51, 52 fayllarından SONRA. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================

-- ================= 1) XƏRİTƏ =================
create table if not exists public.map_cities (
  id int primary key, country text not null, sort int not null, name text not null,
  aliases text[] not null, need int not null
);
create table if not exists public.map_flags (
  user_id uuid not null references public.profiles(id) on delete cascade,
  city_id int not null references public.map_cities(id) on delete cascade,
  at timestamptz not null default now(), primary key (user_id, city_id)
);
alter table public.map_cities enable row level security;
alter table public.map_flags enable row level security;
revoke all on public.map_cities, public.map_flags from anon, authenticated;

insert into public.map_cities (id, country, sort, name, aliases, need) values
 (1,'noun',1,'Nouns','{"Nouns: plural, countable, possessive","Nouns"}',20),
 (2,'noun',2,'Articles','{"Articles","Article"}',20),
 (3,'pron',1,'Pronouns','{"Pronouns","Pronoun"}',15),
 (4,'pron',2,'Quantifiers','{"Quantifiers (much, many, few, little)","Quantifiers"}',15),
 (5,'pron',3,'There is / are','{"There is / there are"}',5),
 (6,'adj',1,'Comparison','{"Degrees of comparison","Comparatives","Comparison"}',20),
 (7,'adj',2,'Adjectives & Adverbs','{"Adjectives and adverbs","Adjectives & Adverbs"}',20),
 (8,'tense',1,'Present','{"Present Simple and Present Continuous","Present Simple","Present Continuous"}',25),
 (9,'tense',2,'Past','{"Past Simple and Past Continuous","Past Simple","Past Continuous"}',25),
 (10,'tense',3,'Present Perfect','{"Present Perfect (Continuous)","Present Perfect"}',20),
 (11,'tense',4,'Past Perfect','{"Past Perfect"}',15),
 (12,'tense',5,'Future','{"Future forms","Future"}',20),
 (13,'tense',6,'Mixed Tenses','{"Mixed tenses","Tense Forms","Tenses"}',25),
 (14,'verb',1,'Irregular Verbs','{"Irregular verbs"}',25),
 (15,'verb',2,'Passive Voice','{"Passive voice"}',20),
 (16,'verb',3,'Modal Verbs','{"Modal verbs","Modals"}',15),
 (17,'verb',4,'Gerund & Infinitive','{"Gerund and infinitive"}',15),
 (18,'syntax',1,'Conditionals','{"Conditional sentences. Wishes","Conditional sentences","Conditionals"}',20),
 (19,'syntax',2,'Reported Speech','{"Reported speech"}',12),
 (20,'syntax',3,'Question Tags','{"Question tags"}',12),
 (21,'syntax',4,'So do I','{"So do I / Neither do I"}',12),
 (22,'syntax',5,'Agreement','{"Subject–verb agreement","Subject-verb agreement"}',12),
 (23,'prep',1,'Prepositions','{"Prepositions"}',20),
 (24,'prep',2,'Conjunctions','{"Conjunctions and linking words","Conjunctions"}',12),
 (25,'vocab',1,'Word Formation','{"Word formation"}',20),
 (26,'vocab',2,'Synonyms','{"Synonyms"}',15),
 (27,'vocab',3,'Antonyms','{"Antonyms"}',15),
 (28,'vocab',4,'Phrasal Verbs','{"Phrasal verbs"}',10)
on conflict (id) do update set country=excluded.country, sort=excluded.sort, name=excluded.name, aliases=excluded.aliases, need=excluded.need;

-- Şəhər üzrə nəticə: sual bankı + gündəlik məşq + sınaqlar
create or replace function public.map_progress(p_user uuid)
returns table (city_id int, ok numeric, n numeric)
language sql stable security definer set search_path = '' as $$
  with al as materialized (select c.id, lower(a) as t from public.map_cities c cross join unnest(c.aliases) a),
  f as (
    select lower(q.topic) as t, (case when b.last_ok then 1 else 0 end)::numeric as v
      from public.bank_progress b join public.daily_questions q on q.id = b.qid where b.user_id = p_user
    union all
    select lower(x.topic), x.frac from public.topic_facts(p_user) x)
  select al.id, sum(f.v), count(*)::numeric from al join f on f.t = al.t group by al.id;
$$;
revoke all on function public.map_progress(uuid) from public, anon, authenticated;

create or replace function public.map_info() returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me(); v_new int[]; v_student boolean; v_cities json;
begin
  select role = 'student' into v_student from public.profiles where id = me;
  create temp table if not exists _mp (city_id int, ok numeric, n numeric) on commit drop;
  delete from pg_temp._mp where true;
  insert into pg_temp._mp select * from public.map_progress(me);
  if v_student then
    with ins as (
      insert into public.map_flags (user_id, city_id)
      select me, c.id from public.map_cities c join pg_temp._mp p on p.city_id = c.id
       where p.ok >= c.need and p.ok / nullif(p.n, 0) >= 0.7
      on conflict do nothing returning city_id)
    select array_agg(city_id) into v_new from ins;
  end if;
  select json_agg(json_build_object('id', c.id, 'country', c.country, 'name', c.name, 'topic', c.aliases[1], 'need', c.need,
      'ok', coalesce(floor(p.ok), 0), 'n', coalesce(p.n, 0),
      'mine', exists (select 1 from public.map_flags f where f.user_id = me and f.city_id = c.id),
      'holders', (select count(*) from public.map_flags f where f.city_id = c.id),
      'first', (select pr.full_name from public.map_flags f join public.profiles pr on pr.id = f.user_id where f.city_id = c.id order by f.at limit 1))
      order by c.country, c.sort) into v_cities
    from public.map_cities c left join pg_temp._mp p on p.city_id = c.id;
  return json_build_object('cities', v_cities, 'new', coalesce(to_json(v_new), '[]'::json), 'student', v_student,
    'top', coalesce((select json_agg(t) from (
        select pr.full_name as name, pr.class_name as class, count(*) as n, pr.id = me as me
          from public.map_flags f join public.profiles pr on pr.id = f.user_id and pr.role = 'student' and pr.status = 'approved'
         group by pr.id order by count(*) desc, max(f.at) limit 10) t), '[]'::json));
end $$;
revoke all on function public.map_info() from public, anon;
grant execute on function public.map_info() to authenticated;

-- ================= 2) SHADOWING =================
create table if not exists public.shadow_clips (
  id serial primary key, level text not null check (level in ('A1','A2','B1','B2')), title text not null check (char_length(title) between 2 and 120),
  source text not null default '', yt text not null check (yt ~ '^[A-Za-z0-9_-]{11}$'),
  t0 int not null default 0 check (t0 >= 0), t1 int not null, sort int not null default 0, active boolean not null default true,
  unique (yt, t0), check (t1 > t0 and t1 - t0 <= 180)
);
create table if not exists public.shadow_done (
  user_id uuid not null references public.profiles(id) on delete cascade, day date not null, level text not null,
  clip_id int not null references public.shadow_clips(id) on delete cascade, reps int not null default 1,
  primary key (user_id, day, level)
);
alter table public.shadow_clips enable row level security;
alter table public.shadow_done enable row level security;
revoke all on public.shadow_clips, public.shadow_done from anon, authenticated;

create or replace function public.shadow_clip_for(p_level text, p_day date) returns public.shadow_clips
language sql stable security definer set search_path = '' as $$
  select (x.c).* from (select c, row_number() over (order by c.sort, c.id) - 1 as i, count(*) over () as n
            from public.shadow_clips c where c.active and c.level = p_level) x
   where x.i = mod(abs(p_day - date '2026-12-31'), x.n::int);
$$;
revoke all on function public.shadow_clip_for(text, date) from public, anon, authenticated;

create or replace function public.shadow_today(p_level text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; v_day date := public.baku_today(); v_lv text; v_streak int := 0; d date;
begin
  select * into me from public.profiles where id = public.bank_me();
  v_lv := case when p_level in ('A1','A2','B1','B2') then p_level
               when me.class_name in ('5','6') then 'A1' when me.class_name in ('7','8') then 'A2'
               when me.class_name in ('9','10') then 'B1' else 'B2' end;
  d := case when exists (select 1 from public.shadow_done where user_id = me.id and day = v_day) then v_day else v_day - 1 end;
  while exists (select 1 from public.shadow_done where user_id = me.id and day = d) loop v_streak := v_streak + 1; d := d - 1; end loop;
  return json_build_object('level', v_lv, 'day', v_day, 'streak', v_streak, 'admin', me.role = 'admin',
    'total', (select count(*) from public.shadow_done where user_id = me.id),
    'today_users', (select count(distinct user_id) from public.shadow_done where day = v_day),
    'days', (select json_agg(json_build_object('day', g::date, 'clip', to_json(public.shadow_clip_for(v_lv, g::date)),
                'done', exists (select 1 from public.shadow_done s where s.user_id = me.id and s.day = g::date and s.level = v_lv)) order by g desc)
               from generate_series(greatest(v_day - 6, date '2026-12-31'), v_day, interval '1 day') g),
    'top', coalesce((select json_agg(t) from (select p.full_name as name, p.class_name as class, count(*) as n, p.id = me.id as me
              from public.shadow_done s join public.profiles p on p.id = s.user_id and p.role = 'student'
             where s.day >= date_trunc('month', v_day)::date group by p.id order by count(*) desc, min(s.day) limit 10) t), '[]'::json));
end $$;

create or replace function public.shadow_finish(p_level text, p_reps int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me(); c public.shadow_clips; v_day date := public.baku_today();
begin
  c := public.shadow_clip_for(p_level, v_day);
  if c.id is null then raise exception 'Klip tapılmadı'; end if;
  insert into public.shadow_done as s (user_id, day, level, clip_id, reps) values (me, v_day, p_level, c.id, least(greatest(coalesce(p_reps, 1), 1), 100))
  on conflict (user_id, day, level) do update set reps = greatest(s.reps, excluded.reps);
end $$;

create or replace function public.admin_shadow(p_act text, p_id int default null, p_level text default null, p_title text default null,
                                              p_yt text default null, p_t0 int default 0, p_t1 int default 60) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if p_act = 'add' then
    insert into public.shadow_clips (level, title, source, yt, t0, t1, sort)
    values (p_level, trim(p_title), 'YouTube', p_yt, p_t0, p_t1, (select coalesce(max(sort), 0) + 1 from public.shadow_clips));
  elsif p_act = 'toggle' then update public.shadow_clips set active = not active where id = p_id;
  elsif p_act = 'level' then update public.shadow_clips set level = p_level where id = p_id;
  end if;
  return (select coalesce(json_agg(c order by c.level, c.sort, c.id), '[]'::json) from public.shadow_clips c);
end $$;
revoke all on function public.shadow_today(text), public.shadow_finish(text, int), public.admin_shadow(text, int, text, text, text, int, int) from public, anon;
grant execute on function public.shadow_today(text), public.shadow_finish(text, int), public.admin_shadow(text, int, text, text, text, int, int) to authenticated;

insert into public.shadow_clips (level, yt, t0, t1, title, source, sort) values
 ('A1','WR9_nsLyaEY',0,60,'Welcome! · 1','VOA Learning English',1),
 ('A1','WR9_nsLyaEY',60,120,'Welcome! · 2','VOA Learning English',2),
 ('A1','WR9_nsLyaEY',120,180,'Welcome! · 3','VOA Learning English',3),
 ('A1','WR9_nsLyaEY',180,231,'Welcome! · 4','VOA Learning English',4),
 ('A1','1-U7o9xjWQc',0,60,'Hello, I''m Anna! · 1','VOA Learning English',5),
 ('A1','1-U7o9xjWQc',60,120,'Hello, I''m Anna! · 2','VOA Learning English',6),
 ('A1','1-U7o9xjWQc',120,180,'Hello, I''m Anna! · 3','VOA Learning English',7),
 ('A1','1-U7o9xjWQc',180,240,'Hello, I''m Anna! · 4','VOA Learning English',8),
 ('A1','IEA9LMy-N3M',0,60,'I''m Here! · 1','VOA Learning English',9),
 ('A1','IEA9LMy-N3M',60,120,'I''m Here! · 2','VOA Learning English',10),
 ('A1','IEA9LMy-N3M',120,180,'I''m Here! · 3','VOA Learning English',11),
 ('A1','IEA9LMy-N3M',180,240,'I''m Here! · 4','VOA Learning English',12),
 ('A1','IEA9LMy-N3M',240,300,'I''m Here! · 5','VOA Learning English',13),
 ('A1','Z5PF-vJdUdc',0,60,'What Is It? · 1','VOA Learning English',14),
 ('A1','Z5PF-vJdUdc',60,120,'What Is It? · 2','VOA Learning English',15),
 ('A1','Z5PF-vJdUdc',120,180,'What Is It? · 3','VOA Learning English',16),
 ('A1','Z5PF-vJdUdc',180,240,'What Is It? · 4','VOA Learning English',17),
 ('A1','Z5PF-vJdUdc',240,300,'What Is It? · 5','VOA Learning English',18),
 ('A1','lDaZB5BBw7M',0,60,'Where Are You? · 1','VOA Learning English',19),
 ('A1','lDaZB5BBw7M',60,120,'Where Are You? · 2','VOA Learning English',20),
 ('A1','lDaZB5BBw7M',120,180,'Where Are You? · 3','VOA Learning English',21),
 ('A1','lDaZB5BBw7M',180,240,'Where Are You? · 4','VOA Learning English',22),
 ('A1','sp0cwcd1fGE',0,60,'Are You Busy? · 1','VOA Learning English',23),
 ('A1','sp0cwcd1fGE',60,120,'Are You Busy? · 2','VOA Learning English',24),
 ('A1','sp0cwcd1fGE',120,180,'Are You Busy? · 3','VOA Learning English',25),
 ('A1','sp0cwcd1fGE',180,235,'Are You Busy? · 4','VOA Learning English',26),
 ('A1','ZfdNbSe7Prw',0,60,'Is It Cold? · 1','VOA Learning English',27),
 ('A1','ZfdNbSe7Prw',60,120,'Is It Cold? · 2','VOA Learning English',28),
 ('A1','ZfdNbSe7Prw',120,180,'Is It Cold? · 3','VOA Learning English',29),
 ('A1','ZfdNbSe7Prw',180,240,'Is It Cold? · 4','VOA Learning English',30),
 ('A1','ZfdNbSe7Prw',240,300,'Is It Cold? · 5','VOA Learning English',31),
 ('A1','34LhID6vT1k',0,60,'Come Over to My Place · 1','VOA Learning English',32),
 ('A1','34LhID6vT1k',60,120,'Come Over to My Place · 2','VOA Learning English',33),
 ('A1','34LhID6vT1k',120,180,'Come Over to My Place · 3','VOA Learning English',34),
 ('A1','34LhID6vT1k',180,240,'Come Over to My Place · 4','VOA Learning English',35),
 ('A1','34LhID6vT1k',240,300,'Come Over to My Place · 5','VOA Learning English',36),
 ('A2','6xZif3WmG7I',0,60,'E.T. · Phone Home · 1','Movieclips',37),
 ('A2','6xZif3WmG7I',60,120,'E.T. · Phone Home · 2','Movieclips',38),
 ('A2','6xZif3WmG7I',120,180,'E.T. · Phone Home · 3','Movieclips',39),
 ('A2','mFl8nzZuExE',0,60,'Shrek · The Muffin Man · 1','Movieclips',40),
 ('A2','mFl8nzZuExE',60,120,'Shrek · The Muffin Man · 2','Movieclips',41),
 ('A2','mFl8nzZuExE',120,180,'Shrek · The Muffin Man · 3','Movieclips',42),
 ('A2','mFl8nzZuExE',180,228,'Shrek · The Muffin Man · 4','Movieclips',43),
 ('A2','_qu4ZBCU6Fc',0,60,'Home Alone · Kevin Washes Up · 1','Movieclips',44),
 ('A2','_qu4ZBCU6Fc',60,120,'Home Alone · Kevin Washes Up · 2','Movieclips',45),
 ('A2','0xWMqsZOYWg',0,60,'E.T. · Getting to Know · 1','Movieclips',46),
 ('A2','0xWMqsZOYWg',60,120,'E.T. · Getting to Know · 2','Movieclips',47),
 ('A2','0xWMqsZOYWg',120,160,'E.T. · Getting to Know · 3','Movieclips',48),
 ('A2','ddXUQu9RC4U',0,60,'Home Alone · Booby Traps · 1','Movieclips',49),
 ('A2','ddXUQu9RC4U',60,120,'Home Alone · Booby Traps · 2','Movieclips',50),
 ('A2','ddXUQu9RC4U',120,158,'Home Alone · Booby Traps · 3','Movieclips',51),
 ('A2','75M1XXEZciU',0,60,'E.T. · I''ll Be Right Here · 1','Movieclips',52),
 ('A2','75M1XXEZciU',60,120,'E.T. · I''ll Be Right Here · 2','Movieclips',53),
 ('A2','75M1XXEZciU',120,180,'E.T. · I''ll Be Right Here · 3','Movieclips',54),
 ('A2','75M1XXEZciU',180,210,'E.T. · I''ll Be Right Here · 4','Movieclips',55),
 ('A2','cyRaZA9ZD08',0,60,'Meet My Family · 1','VOA Learning English',56),
 ('A2','cyRaZA9ZD08',60,120,'Meet My Family · 2','VOA Learning English',57),
 ('A2','cyRaZA9ZD08',120,180,'Meet My Family · 3','VOA Learning English',58),
 ('A2','cyRaZA9ZD08',180,240,'Meet My Family · 4','VOA Learning English',59),
 ('A2','cyRaZA9ZD08',240,300,'Meet My Family · 5','VOA Learning English',60),
 ('A2','c6_7RYaNgdA',0,60,'I Love People-Watching! · 1','VOA Learning English',61),
 ('A2','c6_7RYaNgdA',60,120,'I Love People-Watching! · 2','VOA Learning English',62),
 ('A2','c6_7RYaNgdA',120,180,'I Love People-Watching! · 3','VOA Learning English',63),
 ('A2','c6_7RYaNgdA',180,240,'I Love People-Watching! · 4','VOA Learning English',64),
 ('A2','c6_7RYaNgdA',240,300,'I Love People-Watching! · 5','VOA Learning English',65),
 ('A2','91sCUUVTDV8',0,60,'Are You Free on Friday? · 1','VOA Learning English',66),
 ('A2','91sCUUVTDV8',60,120,'Are You Free on Friday? · 2','VOA Learning English',67),
 ('A2','91sCUUVTDV8',120,180,'Are You Free on Friday? · 3','VOA Learning English',68),
 ('A2','91sCUUVTDV8',180,240,'Are You Free on Friday? · 4','VOA Learning English',69),
 ('A2','91sCUUVTDV8',240,300,'Are You Free on Friday? · 5','VOA Learning English',70),
 ('B1','rHvCQEr_ETk',0,60,'Kung Fu Panda · The Secret Ingredient · 1','Movieclips',71),
 ('B1','rHvCQEr_ETk',60,120,'Kung Fu Panda · The Secret Ingredient · 2','Movieclips',72),
 ('B1','rHvCQEr_ETk',120,179,'Kung Fu Panda · The Secret Ingredient · 3','Movieclips',73),
 ('B1','UvSGGd3ewFI',0,60,'Shrek · Rescuing Princess Fiona · 1','Movieclips',74),
 ('B1','UvSGGd3ewFI',60,120,'Shrek · Rescuing Princess Fiona · 2','Movieclips',75),
 ('B1','UvSGGd3ewFI',120,180,'Shrek · Rescuing Princess Fiona · 3','Movieclips',76),
 ('B1','UvSGGd3ewFI',180,209,'Shrek · Rescuing Princess Fiona · 4','Movieclips',77),
 ('B1','STqJ_Up4iFg',0,60,'Kung Fu Panda · The Legendary Warrior · 1','Movieclips',78),
 ('B1','STqJ_Up4iFg',60,120,'Kung Fu Panda · The Legendary Warrior · 2','Movieclips',79),
 ('B1','STqJ_Up4iFg',120,176,'Kung Fu Panda · The Legendary Warrior · 3','Movieclips',80),
 ('B1','h_bUcNjmuSk',0,60,'Home Alone 2 · Merry Christmas · 1','Movieclips',81),
 ('B1','h_bUcNjmuSk',60,120,'Home Alone 2 · Merry Christmas · 2','Movieclips',82),
 ('B1','h_bUcNjmuSk',120,162,'Home Alone 2 · Merry Christmas · 3','Movieclips',83),
 ('B1','HcREWDplGBo',0,60,'Charlie and the Chocolate Factory · 1','Movieclips',84),
 ('B1','MAviyhpn7Lg',0,60,'Charlie and the Chocolate Factory · 2 · 1','Movieclips',85),
 ('B1','MAviyhpn7Lg',60,108,'Charlie and the Chocolate Factory · 2 · 2','Movieclips',86),
 ('B1','MUn6X9lpOZE',0,60,'Charlie and the Chocolate Factory · 3 · 1','Movieclips',87),
 ('B1','MUn6X9lpOZE',60,120,'Charlie and the Chocolate Factory · 3 · 2','Movieclips',88),
 ('B1','MUn6X9lpOZE',120,158,'Charlie and the Chocolate Factory · 3 · 3','Movieclips',89),
 ('B1','RmISVHxjcAI',0,60,'Charlie and the Chocolate Factory · 4 · 1','Movieclips',90),
 ('B1','RmISVHxjcAI',60,97,'Charlie and the Chocolate Factory · 4 · 2','Movieclips',91),
 ('B1','ckjDSzjU-cQ',0,60,'Charlie and the Chocolate Factory · 5 · 1','Movieclips',92),
 ('B1','ckjDSzjU-cQ',60,120,'Charlie and the Chocolate Factory · 5 · 2','Movieclips',93),
 ('B1','AhbCYVILusc',0,60,'Kung Fu Panda · The Dragon Scroll · 1','Movieclips',94),
 ('B1','AhbCYVILusc',60,120,'Kung Fu Panda · The Dragon Scroll · 2','Movieclips',95),
 ('B1','AhbCYVILusc',120,180,'Kung Fu Panda · The Dragon Scroll · 3','Movieclips',96),
 ('B1','iGVsptoMsKE',0,60,'Cloudy with a Chance of Meatballs · It''s Raining Burgers · 1','Movieclips',97),
 ('B1','iGVsptoMsKE',60,120,'Cloudy with a Chance of Meatballs · It''s Raining Burgers · 2','Movieclips',98),
 ('B1','iGVsptoMsKE',120,180,'Cloudy with a Chance of Meatballs · It''s Raining Burgers · 3','Movieclips',99),
 ('B1','iGVsptoMsKE',180,206,'Cloudy with a Chance of Meatballs · It''s Raining Burgers · 4','Movieclips',100),
 ('B2','TkyLnWm1iCs',0,60,'Back to the Future 2 · Hoverboard · 1','Movieclips',101),
 ('B2','TkyLnWm1iCs',60,120,'Back to the Future 2 · Hoverboard · 2','Movieclips',102),
 ('B2','TkyLnWm1iCs',120,180,'Back to the Future 2 · Hoverboard · 3','Movieclips',103),
 ('B2','G33bjxq7s4Y',0,60,'English in a Minute · Piece of Cake','VOA Learning English',104),
 ('B2','Tn7a8Cv64B4',0,60,'English in a Minute · Break the Ice','VOA Learning English',105),
 ('B2','DLi2txV9IVc',0,60,'English in a Minute · On the Ball','VOA Learning English',106),
 ('B2','b_ka3-253h0',0,60,'English in a Minute · No Brainer','VOA Learning English',107),
 ('B2','BKNJxpdNAtY',0,60,'English in a Minute · Break the News','VOA Learning English',108),
 ('B2','fNk6ZFK8NsI',0,60,'English in a Minute · Around the Corner','VOA Learning English',109),
 ('B2','6_Bb2MoFd5I',0,60,'English in a Minute · Stand the Test of Time','VOA Learning English',110),
 ('B2','_P-OaguXXBM',0,60,'English in a Minute · At Your Fingertips','VOA Learning English',111),
 ('B2','iSTlFeW-Z9M',0,60,'English in a Minute · In the Long Run','VOA Learning English',112),
 ('B2','VLkZ1vuMfNw',0,60,'English in a Minute · Make Waves','VOA Learning English',113),
 ('B2','9jN_ew1_5OI',0,60,'English in a Minute · Bag of Tricks','VOA Learning English',114),
 ('B2','Ab2BBDr0ttw',0,60,'English in a Minute · Mixed Feelings','VOA Learning English',115),
 ('B2','RVY1S0QdOVw',0,60,'English in a Minute · Up for Grabs','VOA Learning English',116),
 ('B2','qFhCU9UWbq8',0,60,'English in a Minute · Zone Out','VOA Learning English',117),
 ('B2','7dbaRnVIdJA',0,60,'English in a Minute · Over the Top','VOA Learning English',118),
 ('B2','IQh6izHb8nc',0,60,'English in a Minute · Red Tape','VOA Learning English',119),
 ('B2','hjcBetMUCbA',0,60,'English @ the Movies · You Can''t Handle the Truth · 1','VOA Learning English',120),
 ('B2','hjcBetMUCbA',60,120,'English @ the Movies · You Can''t Handle the Truth · 2','VOA Learning English',121),
 ('B2','d8M5WDHTWmo',0,60,'English @ the Movies · Fit In · 1','VOA Learning English',122),
 ('B2','d8M5WDHTWmo',60,120,'English @ the Movies · Fit In · 2','VOA Learning English',123),
 ('B2','zV_zAcCiXnc',0,60,'English @ the Movies · You Got This · 1','VOA Learning English',124),
 ('B2','zV_zAcCiXnc',60,120,'English @ the Movies · You Got This · 2','VOA Learning English',125),
 ('B2','ooWTdGQdPGE',0,60,'English @ the Movies · The Real Deal · 1','VOA Learning English',126),
 ('B2','ooWTdGQdPGE',60,120,'English @ the Movies · The Real Deal · 2','VOA Learning English',127),
 ('B2','aB1PvTNmSQw',0,60,'English @ the Movies · Ahead of Your Time · 1','VOA Learning English',128),
 ('B2','aB1PvTNmSQw',60,120,'English @ the Movies · Ahead of Your Time · 2','VOA Learning English',129)
on conflict (yt, t0) do nothing;

-- ================= 3) OLİMPİADA =================
create table if not exists public.olymps (
  id serial primary key, month date not null unique, title text not null, story text not null,
  s1_from timestamptz not null, s1_to timestamptz not null, s2_from timestamptz not null, s2_to timestamptz not null,
  s3_from timestamptz not null, s3_to timestamptz not null, semi_n int not null default 10
);
create table if not exists public.olymp_tasks (
  olymp_id int not null references public.olymps(id) on delete cascade, stage int not null check (stage between 1 and 3), n int not null,
  kind text not null, q jsonb not null, ans jsonb not null, primary key (olymp_id, stage, n)
);
create table if not exists public.olymp_runs (
  olymp_id int not null references public.olymps(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade,
  stage int not null, league text not null, started_at timestamptz not null default clock_timestamp(), deadline timestamptz not null,
  finished_at timestamptz, answers jsonb not null default '{}'::jsonb, score int, secs int, away int not null default 0,
  primary key (olymp_id, user_id, stage)
);
alter table public.olymps enable row level security;
alter table public.olymp_tasks enable row level security;
alter table public.olymp_runs enable row level security;
revoke all on public.olymps, public.olymp_tasks, public.olymp_runs from anon, authenticated;

create or replace function public.olymp_norm(t text) returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(regexp_replace(lower(translate(coalesce(t, ''), 'İIıi’', 'iiii''')), '[^a-z0-9'' ]', ' ', 'g'), '\s+', ' ', 'g')) $$;
create or replace function public.olymp_ok(p_ans jsonb, p_given text) returns boolean language sql immutable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements_text(p_ans) a where public.olymp_norm(a) = public.olymp_norm(p_given)) $$;

create or replace function public.olymp_close(p_o int, p_u uuid, p_s int) returns void
language sql security definer set search_path = '' as $$
  update public.olymp_runs r set finished_at = least(clock_timestamp(), r.deadline),
    secs = greatest(1, extract(epoch from least(clock_timestamp(), r.deadline) - r.started_at))::int,
    score = (select coalesce(sum(case when public.olymp_ok(t.ans, r.answers->>t.n::text) then 10 else 0 end), 0)
               from public.olymp_tasks t where t.olymp_id = r.olymp_id and t.stage = r.stage)
   where r.olymp_id = p_o and r.user_id = p_u and r.stage = p_s and r.finished_at is null $$;

create or replace function public.olymp_rank(p_o int, p_s int)
returns table (user_id uuid, league text, score int, secs int, rk bigint)
language sql stable security definer set search_path = '' as $$
  select r.user_id, r.league, r.score, r.secs, row_number() over (partition by r.league order by r.score desc, r.secs, r.finished_at)
    from public.olymp_runs r join public.profiles p on p.id = r.user_id and p.role = 'student' and p.status = 'approved'
   where r.olymp_id = p_o and r.stage = p_s and r.finished_at is not null $$;

create or replace function public.olymp_can(o public.olymps, p_u uuid, p_s int) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_s when 1 then true
    when 2 then now() >= o.s1_to and exists (select 1 from public.olymp_rank(o.id, 1) x where x.user_id = p_u and x.rk <= o.semi_n and x.score > 0)
    when 3 then now() >= o.s2_to and exists (select 1 from public.olymp_rank(o.id, 2) x where x.user_id = p_u and x.rk <= 2 and x.score > 0) else false end $$;
revoke all on function public.olymp_norm(text), public.olymp_ok(jsonb, text), public.olymp_close(int, uuid, int), public.olymp_rank(int, int), public.olymp_can(public.olymps, uuid, int) from public, anon, authenticated;

create or replace function public.olymp_info() returns json
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; o public.olymps; r record;
begin
  select * into me from public.profiles where id = public.bank_me();
  select * into o from public.olymps where month <= date_trunc('month', public.baku_today() + 7)::date order by month desc limit 1;
  if o.id is null then return json_build_object('none', true); end if;
  for r in select user_id, stage from public.olymp_runs where olymp_id = o.id and finished_at is null and clock_timestamp() > deadline + interval '20 seconds' loop
    perform public.olymp_close(o.id, r.user_id, r.stage);
  end loop;
  return json_build_object('id', o.id, 'title', o.title, 'story', o.story, 'now', now(), 'admin', me.role = 'admin', 'semi_n', o.semi_n,
    'league', case when me.class_name in ('5','6','7','8') then 'J' else 'S' end,
    'stages', (select json_agg(json_build_object('s', s, 'from', f, 'to', t, 'open', now() >= f and now() < t, 'over', now() >= t,
        'tasks', (select count(*) from public.olymp_tasks k where k.olymp_id = o.id and k.stage = s),
        'can', me.role = 'student' and public.olymp_can(o, me.id, s),
        'run', (select json_build_object('finished', z.finished_at is not null, 'score', z.score, 'secs', z.secs) from public.olymp_runs z where z.olymp_id = o.id and z.user_id = me.id and z.stage = s),
        'rank', (select json_agg(json_build_object('name', p.full_name, 'class', p.class_name, 'league', x.league, 'score', x.score, 'secs', x.secs, 'rk', x.rk, 'me', x.user_id = me.id,
                    'away', case when me.role = 'admin' then (select away from public.olymp_runs w where w.olymp_id = o.id and w.user_id = x.user_id and w.stage = s) end) order by x.league, x.rk)
                   from public.olymp_rank(o.id, s) x join public.profiles p on p.id = x.user_id where x.rk <= 20 or x.user_id = me.id),
        'review', case when now() >= t and exists (select 1 from public.olymp_runs z where z.olymp_id = o.id and z.user_id = me.id and z.stage = s) or me.role = 'admin' then
                   (select json_agg(json_build_object('n', k.n, 'kind', k.kind, 'q', k.q, 'ans', k.ans->>0,
                        'given', (select z.answers->>k.n::text from public.olymp_runs z where z.olymp_id = o.id and z.user_id = me.id and z.stage = s),
                        'ok', public.olymp_ok(k.ans, (select z.answers->>k.n::text from public.olymp_runs z where z.olymp_id = o.id and z.user_id = me.id and z.stage = s))) order by k.n)
                      from public.olymp_tasks k where k.olymp_id = o.id and k.stage = s) end) order by s)
      from (values (1, o.s1_from, o.s1_to), (2, o.s2_from, o.s2_to), (3, o.s3_from, o.s3_to)) v(s, f, t)));
end $$;

create or replace function public.olymp_start(p_stage int) returns json
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; o public.olymps; r public.olymp_runs; f timestamptz; t timestamptz;
begin
  select * into me from public.profiles where id = public.bank_me();
  if me.role <> 'student' then raise exception 'Olimpiadada yalnız şagirdlər iştirak edir'; end if;
  select * into o from public.olymps where month <= date_trunc('month', public.baku_today() + 7)::date order by month desc limit 1;
  f := case p_stage when 1 then o.s1_from when 2 then o.s2_from when 3 then o.s3_from end;
  t := case p_stage when 1 then o.s1_to when 2 then o.s2_to when 3 then o.s3_to end;
  if f is null or now() < f or now() >= t then raise exception 'Bu mərhələ hazırda açıq deyil'; end if;
  if not public.olymp_can(o, me.id, p_stage) then raise exception 'Bu mərhələyə yalnız keçid qazananlar daxil ola bilər'; end if;
  insert into public.olymp_runs (olymp_id, user_id, stage, league, deadline)
  values (o.id, me.id, p_stage, case when me.class_name in ('5','6','7','8') then 'J' else 'S' end,
          least(t, clock_timestamp() + case p_stage when 1 then interval '15 minutes' when 2 then interval '12 minutes' else interval '10 minutes' end))
  on conflict do nothing;
  select * into r from public.olymp_runs where olymp_id = o.id and user_id = me.id and stage = p_stage;
  if r.finished_at is null and clock_timestamp() > r.deadline then perform public.olymp_close(o.id, me.id, p_stage); r.finished_at := now(); end if;
  if r.finished_at is not null then raise exception 'Bu mərhələni artıq bitirmisən'; end if;
  return json_build_object('left', extract(epoch from r.deadline - clock_timestamp()), 'answers', r.answers,
    'tasks', (select json_agg(json_build_object('n', k.n, 'kind', k.kind, 'q', k.q) order by k.n) from public.olymp_tasks k where k.olymp_id = o.id and k.stage = p_stage));
end $$;

create or replace function public.olymp_save(p_stage int, p_answers jsonb, p_away int default 0, p_done boolean default false) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me(); r public.olymp_runs;
begin
  select * into r from public.olymp_runs where user_id = me and stage = p_stage and finished_at is null order by started_at desc limit 1 for update;
  if r.user_id is null then return json_build_object('closed', true); end if;
  if clock_timestamp() <= r.deadline + interval '15 seconds' and jsonb_typeof(p_answers) = 'object' and length(p_answers::text) < 6000 then
    update public.olymp_runs set answers = p_answers, away = greatest(away, least(coalesce(p_away, 0), 999))
     where olymp_id = r.olymp_id and user_id = me and stage = p_stage;
  end if;
  if p_done or clock_timestamp() > r.deadline then
    perform public.olymp_close(r.olymp_id, me, p_stage);
    return (select json_build_object('done', true, 'score', score, 'secs', secs) from public.olymp_runs where olymp_id = r.olymp_id and user_id = me and stage = p_stage);
  end if;
  return json_build_object('ok', true);
end $$;

create or replace function public.admin_olymp_dates(p_id int, d timestamptz[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if array_length(d, 1) is distinct from 6 or array_position(d, null) is not null or not (d[1] < d[2] and d[2] <= d[3] and d[3] < d[4] and d[4] <= d[5] and d[5] < d[6]) then raise exception 'Tarixlər ardıcıl olmalıdır'; end if;
  update public.olymps set s1_from=d[1], s1_to=d[2], s2_from=d[3], s2_to=d[4], s3_from=d[5], s3_to=d[6] where id = p_id;
end $$;
revoke all on function public.olymp_info(), public.olymp_start(int), public.olymp_save(int, jsonb, int, boolean), public.admin_olymp_dates(int, timestamptz[]) from public, anon;
grant execute on function public.olymp_info(), public.olymp_start(int), public.olymp_save(int, jsonb, int, boolean), public.admin_olymp_dates(int, timestamptz[]) to authenticated;

insert into public.olymps (month, title, story, s1_from, s1_to, s2_from, s2_to, s3_from, s3_to) values
 ('2027-01-01', 'The Stolen New Year Star', 'Yeni il gecəsi Winter Town şəhərinin yolkasından qızıl ulduz oğurlanıb! Şifrələri aç, şahidləri dinlə, səhvləri tap və ulduzu geri qaytar.',
  '2027-01-04 00:00+04', '2027-01-11 00:00+04', '2027-01-12 00:00+04', '2027-01-15 00:00+04', '2027-01-16 10:00+04', '2027-01-16 22:00+04')
on conflict (month) do nothing;

insert into public.olymp_tasks (olymp_id, stage, n, kind, q, ans)
select o.id, v.s, v.n, v.k, v.q::jsonb, v.a::jsonb from public.olymps o cross join (values
 (1,1,'type','{"t":"Hərfləri düzgün sıraya düz.","code":"R A T S","clue":"It shines in the sky at night."}','["STAR"]'),
 (1,2,'type','{"t":"Rəqəm şifrəsi: A = 1, B = 2, C = 3 …","code":"19 – 14 – 15 – 23","clue":"It is white and cold."}','["SNOW"]'),
 (1,3,'mc','{"t":"Oğrunun qeydini oxu.","text":"I went out through the window because the door was locked. My boots are still wet, and I left white footprints on the floor.","q":"What was the weather like outside?","o":["Hot and sunny","Snowy","Windy but dry","Foggy and warm"]}','["1"]'),
 (1,4,'error','{"t":"Səhv olan hissəni tap.","o":["The guard","didn''t saw","anyone","near the tree."]}','["1"]'),
 (1,5,'order','{"t":"Sözlərdən cümlə qur.","w":["stolen","the","night","was","last","star"]}','["the star was stolen last night","last night the star was stolen"]'),
 (1,6,'listen','{"t":"Stansiya elanını dinlə.","say":"Attention, please. The train to Winter Town leaves at a quarter to nine, from platform four.","q":"What time does the train leave?","o":["8:15","8:45","9:15","9:45"]}','["1"]'),
 (1,7,'error','{"t":"Səhv olan hissəni tap.","o":["There were","much people","in the square","at midnight."]}','["1"]'),
 (1,8,'type','{"t":"Hər hərf əlifbada 1 addım irəli çəkilib (A → B). Geri qaytar.","code":"H J G U","clue":"You open it on New Year''s Eve."}','["GIFT"]'),
 (1,9,'order','{"t":"Sözlərdən sual cümləsi qur.","w":["ever","to","you","Winter Town","have","been"]}','["have you ever been to winter town"]'),
 (1,10,'mc','{"t":"Ulduz saat 9-da oğurlanıb. İfadələri oxu.","text":"Anna: I was at the cinema with six friends until ten. Ben: I was at home all evening and never went outside. (His coat is covered with fresh snow.) Clara: I was working at the hospital all night. The doctors saw me.","q":"Who is probably lying?","o":["Anna","Ben","Clara","Nobody"]}','["1"]'),
 (2,1,'type','{"t":"Hər hərf əlifbada 2 addım irəli çəkilib (A → C). Geri qaytar.","code":"D T K F I G","clue":"You cross a river on it."}','["BRIDGE"]'),
 (2,2,'type','{"t":"Eyni hərflərdən başqa söz düzəlt.","code":"S I L E N T","clue":"You do it with your ears."}','["LISTEN"]'),
 (2,3,'mc','{"t":"Məktubu oxu.","text":"By the time you read this, I will have left the town. Don''t look for me at the station: I have never trusted trains. The sea has always been my friend.","q":"How is the writer probably travelling?","o":["By train","By plane","By ship","On foot"]}','["2"]'),
 (2,4,'error','{"t":"Səhv olan hissəni tap.","o":["If I","would know","the answer,","I would tell you."]}','["1"]'),
 (2,5,'listen','{"t":"Gizli zəngi dinlə.","say":"Listen carefully. Don''t come to the library itself. Meet me in the garden behind it at half past six, and leave your phone at home.","q":"Where will they meet?","o":["In the library","Behind the library","At home","In front of the library"]}','["1"]'),
 (2,6,'order','{"t":"Sözlərdən cümlə qur.","w":["where","hidden","asked","I","the key","me","had","she"]}','["she asked me where i had hidden the key"]'),
 (2,7,'error','{"t":"Səhv olan hissəni tap.","o":["He has been living","in this town","since","three years."]}','["2"]'),
 (2,8,'type','{"t":"Hər cümlənin BİRİNCİ hərfini götür.","code":"Cats love cold nights. Look under the table. Open the small box. Count to ten. Keep quiet.","clue":"It tells you the time."}','["CLOCK"]'),
 (2,9,'order','{"t":"Sözlərdən cümlə qur.","w":["written","must","by the mayor","the letter","been","have"]}','["the letter must have been written by the mayor"]'),
 (2,10,'mc','{"t":"Üç qutudan yalnız BİRİNİN üstündəki yazı doğrudur.","text":"RED box: The star is in this box. BLUE box: The star is not in this box. GREEN box: The star is not in the red box.","q":"Where is the star?","o":["In the red box","In the blue box","In the green box","It is impossible to say"]}','["1"]'),
 (3,1,'type','{"t":"Güzgü əlifbası: A ↔ Z, B ↔ Y, C ↔ X …","code":"D R M G V I","clue":"The coldest season."}','["WINTER"]'),
 (3,2,'error','{"t":"Səhv olan hissəni tap.","o":["Hardly","I had closed","the door","when the lights went out."]}','["1"]'),
 (3,3,'listentype','{"t":"Seyfin kodunu dinlə və rəqəmlə yaz.","say":"The first number is not fourteen, but forty. Now add the number of days in a week. That is the code."}','["47","forty seven"]'),
 (3,4,'order','{"t":"Sözlərdən cümlə qur.","w":["he also","not only","ran away","did","but","he lie"]}','["not only did he lie but he also ran away"]'),
 (3,5,'mc','{"t":"Son ifadəni oxu.","text":"The mayor said: I needn''t have hired a detective. The star was on my own roof the whole time.","q":"What does the mayor mean?","o":["He didn''t hire a detective","He hired a detective, but it was not necessary","He must hire a detective now","He is not allowed to hire a detective"]}','["1"]'),
 (3,6,'type','{"t":"Hər üç boşluğa uyğun gələn BİR sözü tap.","code":"___ care  ·  ___ place  ·  ___ a break","clue":"4 letters"}','["TAKE"]'),
 (3,7,'error','{"t":"Səhv olan hissəni tap.","o":["The news","about the star","have surprised","everybody in town."]}','["2"]'),
 (3,8,'type','{"t":"Hər sözün SONUNCU hərfini götür.","code":"lamp – apple – sea – music – brave","clue":"The opposite of war."}','["PEACE"]')
) v(s, n, k, q, a) where o.month = '2027-01-01'
on conflict (olymp_id, stage, n) do update set kind = excluded.kind, q = excluded.q, ans = excluded.ans;

-- Olimpiada yazarkən də Wordora AI bağlıdır
create or replace function public.ai_busy(p_u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.attempts a where a.user_id = p_u and a.status = 'in_progress' and now() < a.deadline + interval '30 seconds')
      or exists (select 1 from public.olymp_runs r where r.user_id = p_u and r.finished_at is null and now() < r.deadline) $$;
revoke all on function public.ai_busy(uuid) from public, anon, authenticated;
create or replace function public.ai_take()
returns json
language plpgsql security definer set search_path = ''
as $$
declare me public.profiles; v_day date := (now() at time zone 'Asia/Baku')::date; v_n int; v_lim int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then return json_build_object('ok', false, 'reason', 'login'); end if;
  if me.role <> 'admin' and public.ai_busy(me.id) then
    return json_build_object('ok', false, 'reason', 'exam');
  end if;
  v_lim := public.ai_limit_for(me.role);
  insert into public.ai_usage as u (user_id, day, n) values (me.id, v_day, 1)
  on conflict (user_id, day) do update set n = u.n + 1 where u.n < v_lim
  returning n into v_n;
  if v_n is null then return json_build_object('ok', false, 'reason', 'limit', 'limit', v_lim); end if;
  return json_build_object('ok', true, 'left', v_lim - v_n, 'limit', v_lim, 'name', split_part(coalesce(me.full_name, ''), ' ', 1));
end;
$$;
create or replace function public.ai_status()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare me public.profiles; v_lim int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then raise exception 'Giriş yoxdur'; end if;
  v_lim := public.ai_limit_for(me.role);
  return json_build_object('limit', v_lim,
    'left', v_lim - coalesce((select n from public.ai_usage where user_id = me.id and day = (now() at time zone 'Asia/Baku')::date), 0),
    'exam', me.role <> 'admin' and public.ai_busy(me.id),
    'admin', me.role = 'admin');
end;
$$;
