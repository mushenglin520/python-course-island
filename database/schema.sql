-- Python 程式設計 3D 課程島：Supabase PostgreSQL 資料表（第五階段）
-- 存取原則：學生僅能存取自己的紀錄；教師僅能查閱授課班級學生的資料（RLS）。
-- 在 Supabase SQL Editor 執行本檔即可建立。

create extension if not exists "pgcrypto";

-- ---------- 班級與使用者 ----------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  teacher_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade, -- 使用者ID
  full_name text,                                                    -- 姓名
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')), -- 角色
  class_id uuid references public.classes (id) on delete set null,   -- 班級
  created_at timestamptz not null default now()
);

create table if not exists public.avatars (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  nickname text not null,
  body text not null default 'standard',      -- 人物模型
  hair text not null default 'short',         -- 髮型
  hair_color text not null default '#1f1a17',
  skin text not null default '#f6c9a4',
  outfit text not null default 'student',     -- 服裝
  accessories jsonb not null default '{}'::jsonb, -- 眼鏡、背包、帽子
  updated_at timestamptz not null default now()
);

-- ---------- 課程結構（對應 src/data/*.json）----------
create table if not exists public.islands (
  id text primary key,              -- 島嶼ID（A–D）
  name text not null,
  color text not null,
  sort_order int not null,
  pos_x real not null,              -- 座標
  pos_z real not null
);

create table if not exists public.buildings (
  id text primary key,              -- 建築ID（01–12）
  island_id text not null references public.islands (id),
  name text not null,
  chapter text not null,            -- 章節
  pos_x real,
  pos_z real
);

create table if not exists public.lessons (
  week int primary key check (week between 1 and 30), -- 週次
  building_id text not null references public.buildings (id),
  title text not null,
  objectives jsonb not null default '[]'::jsonb,       -- 學習目標
  content jsonb not null default '[]'::jsonb,          -- 教材
  example_code text,
  video_url text,                                      -- 影片
  is_open boolean not null default true                -- 教師可控制章節開放
);

create table if not exists public.missions (
  id text primary key,
  week int not null references public.lessons (week),
  title text not null,
  description text not null,                           -- 任務內容
  difficulty int not null default 1 check (difficulty between 1 and 5), -- 難度
  xp int not null default 50,                          -- 經驗值
  starter_code text,
  stdin text,
  checks jsonb not null default '[]'::jsonb
);

create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  building_id text not null references public.buildings (id),
  question text not null,                              -- 題目
  options jsonb not null,
  answer int not null,                                 -- 答案
  points int not null default 1,                       -- 配分
  explain text
);

-- ---------- 學習歷程 ----------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  mission_id text not null references public.missions (id),
  code text not null,                                  -- 程式碼
  passed boolean not null,
  test_result jsonb,                                   -- 測試結果
  submitted_at timestamptz not null default now()      -- 提交時間
);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  building_id text not null references public.buildings (id),
  answers jsonb not null,                              -- 學生答案
  score int not null,                                  -- 測驗成績
  total int not null,
  attempted_at timestamptz not null default now()
);

create table if not exists public.progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week int not null references public.lessons (week),
  lesson_done_at timestamptz,                          -- 學習狀態
  practice_done_at timestamptz,
  mission_done_at timestamptz,
  completion real not null default 0,                  -- 完成率
  time_spent_ms bigint not null default 0,             -- 停留時間
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);

-- XP 與正式成績分開；reward_key 唯一，避免重複領取同一任務獎勵
create table if not exists public.xp_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_key text not null,                            -- 例：lesson:3、mission:7、island:B
  amount int not null,
  created_at timestamptz not null default now(),
  primary key (user_id, reward_key)
);

create table if not exists public.achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge text not null,                                 -- 徽章
  condition text,                                      -- 取得條件
  earned_at timestamptz not null default now(),        -- 取得時間
  primary key (user_id, badge)
);

create table if not exists public.ai_chat_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  building_id text references public.buildings (id),
  week int,
  question text not null,                              -- AI助教問答紀錄
  answer text not null,
  created_at timestamptz not null default now()
);

-- ---------- 權限輔助函式 ----------
create or replace function public.is_teacher_of(student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    join public.classes c on c.id = p.class_id
    where p.id = student and c.teacher_id = auth.uid()
  );
$$;

create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.my_class_id()
returns uuid language sql stable security definer set search_path = public as $$
  select class_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin'));
$$;

-- ---------- Row Level Security ----------
alter table public.classes enable row level security;
alter table public.profiles enable row level security;
alter table public.avatars enable row level security;
alter table public.islands enable row level security;
alter table public.buildings enable row level security;
alter table public.lessons enable row level security;
alter table public.missions enable row level security;
alter table public.quizzes enable row level security;
alter table public.submissions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.progress enable row level security;
alter table public.xp_events enable row level security;
alter table public.achievements enable row level security;
alter table public.ai_chat_logs enable row level security;

-- 課程內容：登入者皆可讀，教師可維護
create policy "content readable" on public.islands for select to authenticated using (true);
create policy "content readable" on public.buildings for select to authenticated using (true);
create policy "content readable" on public.lessons for select to authenticated using (is_open or public.is_teacher());
create policy "content readable" on public.missions for select to authenticated using (true);
create policy "teacher manage lessons" on public.lessons for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy "teacher manage missions" on public.missions for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
create policy "teacher manage quizzes" on public.quizzes for all to authenticated using (public.is_teacher()) with check (public.is_teacher());
-- 學生作答時由後端讀取題目，避免直接拿到答案欄位
create policy "teacher read quizzes" on public.quizzes for select to authenticated using (public.is_teacher());

-- 班級：教師管理自己的班級
create policy "teacher own classes" on public.classes for all to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy "student sees own class" on public.classes for select to authenticated
  using (id = public.my_class_id());

-- 個人資料（以 security definer 函式查詢，避免 policy 自我參照造成遞迴）
create policy "self profile" on public.profiles for select to authenticated using (id = auth.uid() or public.is_teacher_of(id));
create policy "self profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = public.my_role());
create policy "self profile insert" on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'student');

-- 學習歷程資料：本人可讀寫，授課教師可讀
do $$
declare t text;
begin
  foreach t in array array['avatars', 'submissions', 'quiz_attempts', 'progress', 'xp_events', 'achievements', 'ai_chat_logs'] loop
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy "teacher reads class" on public.%I for select to authenticated using (public.is_teacher_of(user_id))', t);
  end loop;
end $$;

-- 常用索引
create index if not exists submissions_user_idx on public.submissions (user_id, submitted_at desc);
create index if not exists quiz_attempts_user_idx on public.quiz_attempts (user_id, attempted_at desc);
create index if not exists ai_logs_user_idx on public.ai_chat_logs (user_id, created_at desc);
create index if not exists profiles_class_idx on public.profiles (class_id);
