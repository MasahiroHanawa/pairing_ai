-- ワイン分析キャッシュテーブル
-- AIによるワイン分析結果を保存し、同一ワイン名での再分析を防止する

create table if not exists public.wine_analysis_cache (
  id uuid primary key default gen_random_uuid(),
  normalized_name text not null unique,
  display_name text not null,
  wine_type text not null check (wine_type in ('red', 'white', 'sparkling', 'rose')),
  characteristics text[] not null default '{}',
  description text,
  pairing_tags text[] not null default '{}',
  ai_response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 検索用インデックス
create index if not exists wine_analysis_cache_normalized_idx
on public.wine_analysis_cache(normalized_name);

-- RLS有効化
alter table public.wine_analysis_cache enable row level security;

-- 誰でも閲覧可能
create policy "wine_analysis_cache_select_public"
on public.wine_analysis_cache for select using (true);

-- 挿入はサーバーサイドのみ（service roleまたはAPI経由）
-- anon keyからの直接挿入は不可
