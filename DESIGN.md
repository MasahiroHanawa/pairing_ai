# Wine x Recipe Pairing MVP - Design Spec v0.1

## 0. 目的 / MVPスコープ
### 目的
- 自炊料理に合う「ワインタイプ（スタイル）」を素早く提案する
- ユーザー投稿レビューで精度を上げていく
- 初期データ不足は seed（雛形データ）で補い、UGCが増えたらUGC優先へ置き換える

### MVPでやること
- 閲覧：ログイン不要
  - 料理検索
  - 料理詳細：合うワインタイプランキング表示（UGC優先、足りない分をseedで補完）
- 投稿：ログイン必須
  - 料理名（既存選択 or 新規）
  - レシピURL（任意）
  - ワインタイプ（赤/白/泡/ロゼ：必須）
  - 評価（⭐1-5：必須）
  - コメント（任意）
  - （任意）ワイン銘柄入力（あとから拡張。MVPでは任意入力に留める）
- AI処理：投稿時のみ
  - 料理/ワインタイプのタグ推定（固定語彙）
  - ペアリング理由（短文）生成
  - 結果はDBに保存し、二度目以降は再利用（キャッシュ）

### MVPでやらない（後回し）
- 銘柄ベースの精密推薦（DB/外部API/バーコード等）
- SNS機能（フォロー等）
- プッシュ通知
- 多言語対応
- 高度な推薦アルゴリズム（協調フィルタリング等）

---

## 1. アーキテクチャ
- Frontend: Web（Next.js推奨 / React）
- Backend: Supabase
  - Postgres（DB）
  - Auth（Google / Magic Link）
  - Storage（料理写真は後で）
  - Edge Functions（AIタグ付け・理由生成）
- LLM: OpenAI API（投稿時のみ呼び出し）

基本方針：
- DB操作は supabase-js を基本とする
- 「items/pairings をクライアントから直接作らせる」のは荒れやすいので、MVPでは
  - reviews insert はクライアントOK（RLSで制御）
  - items/pairings の作成・正規化・AI処理は Edge Function 経由（推奨）
  - ただし最初の開発速度優先なら items 作成だけクライアント許可でも可（後で閉じる）

---

## 2. データモデル
### 概念
- Item: 料理 or ワインタイプ（赤/白/泡/ロゼ）
- Recipe: 料理に紐づくレシピURL
- Pairing: 料理×ワインタイプの組み合わせの箱（AI理由/seed情報を持つ）
- Review: ユーザー評価（UGC）

### タグ（固定語彙）
- 味: sweet, salty, sour, bitter, umami
- 強さ: light, medium, bold
- 脂: fatty, creamy
- 辛: spicy
- 香り: citrus, floral, herbal, smoky, woody, roasted
- 口当たり: crisp, tannic, fizzy
- 調理: fried, grilled, stewed, raw
- 食材寄り: tomato, dairy, seafood, red_meat, chicken, mushroom
※まず30個前後に固定し、AIはこの語彙から選ぶだけにする

### 推薦の単位（重要）
- MVPの推薦は「ワイン銘柄」ではなく「ワインタイプ（赤/白/泡/ロゼ）」
- 銘柄入力は任意で保存はするが、推薦ロジックの主軸にしない（後で拡張）

---

## 3. DBスキーマ（Supabase / Postgres）
### 3.1 拡張機能
- pg_trgm（曖昧検索・類似検索用）
- uuid-ossp（UUID生成）

### 3.2 SQL（テーブル + Index）
※ Supabase SQL Editor で実行

-- extensions
create extension if not exists "uuid-ossp";
create extension if not exists pg_trgm;

-- enums
do $$ begin
  create type item_type as enum ('dish','drink');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type drink_category as enum ('red','white','sparkling','rose');
exception when duplicate_object then null;
end $$;

-- items
create table if not exists public.items (
  id uuid primary key default uuid_generate_v4(),
  type item_type not null,
  name text not null,
  normalized_name text not null,
  -- dish: null / drink: must be set to one of categories
  drink_category drink_category,
  tags text[] not null default '{}',
  meta jsonb not null default '{}'::jsonb,
  created_by uuid null references auth.users(id),
  created_at timestamptz not null default now()
);

-- for dish uniqueness
create unique index if not exists items_dish_normalized_unique
on public.items(normalized_name)
where type = 'dish';

-- for drink uniqueness (by category)
create unique index if not exists items_drink_category_unique
on public.items(drink_category)
where type = 'drink';

-- search indexes
create index if not exists items_name_trgm_idx on public.items using gin (name gin_trgm_ops);
create index if not exists items_normalized_trgm_idx on public.items using gin (normalized_name gin_trgm_ops);

-- recipes
create table if not exists public.recipes (
  id uuid primary key default uuid_generate_v4(),
  dish_item_id uuid not null references public.items(id) on delete cascade,
  source_url text,
  created_by uuid null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists recipes_dish_idx on public.recipes(dish_item_id);

-- pairings
create table if not exists public.pairings (
  id uuid primary key default uuid_generate_v4(),
  dish_item_id uuid not null references public.items(id) on delete cascade,
  drink_item_id uuid not null references public.items(id) on delete cascade,
  ai_reason_short text,
  ai_reason jsonb not null default '{}'::jsonb,
  ai_reason_tags text[] not null default '{}',
  seed_source text,
  created_at timestamptz not null default now(),
  unique(dish_item_id, drink_item_id)
);

create index if not exists pairings_dish_idx on public.pairings(dish_item_id);
create index if not exists pairings_drink_idx on public.pairings(drink_item_id);

-- reviews
create table if not exists public.reviews (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pairing_id uuid not null references public.pairings(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique(user_id, pairing_id)
);

create index if not exists reviews_pairing_idx on public.reviews(pairing_id);
create index if not exists reviews_user_idx on public.reviews(user_id);

### 3.3 seed用：基本のdrink items作成（赤/白/泡/ロゼ）
-- まず drink items を4つだけ作る（固定）
insert into public.items (type, name, normalized_name, drink_category, tags)
values
('drink', 'Red Wine', 'red_wine', 'red', '{}'),
('drink', 'White Wine', 'white_wine', 'white', '{}'),
('drink', 'Sparkling Wine', 'sparkling_wine', 'sparkling', '{}'),
('drink', 'Rose Wine', 'rose_wine', 'rose', '{}')
on conflict do nothing;

---

## 4. セキュリティ（RLS）
方針：
- 閲覧（SELECT）は基本公開
- reviews の INSERT はログイン必須
- reviews の UPDATE/DELETE は本人のみ
- items/recipes/pairings は原則読み取り公開
  - 生成は Edge Function 経由を推奨（クライアント直挿入は最小化）

### 4.1 RLS有効化
alter table public.items enable row level security;
alter table public.recipes enable row level security;
alter table public.pairings enable row level security;
alter table public.reviews enable row level security;

### 4.2 policies（公開読み取り）
create policy "items_select_public"
on public.items for select
using (true);

create policy "recipes_select_public"
on public.recipes for select
using (true);

create policy "pairings_select_public"
on public.pairings for select
using (true);

create policy "reviews_select_public"
on public.reviews for select
using (true);

### 4.3 policies（reviews：投稿はログイン必須、編集削除は本人）
create policy "reviews_insert_authenticated"
on public.reviews for insert
with check (auth.uid() = user_id);

create policy "reviews_update_owner"
on public.reviews for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "reviews_delete_owner"
on public.reviews for delete
using (auth.uid() = user_id);

### 4.4 items/recipes/pairings の insert は当面 Edge Function 推奨
（クライアントから直に作る場合は、以下を追加）
-- create policy "items_insert_authenticated"
-- on public.items for insert
-- with check (auth.uid() = created_by);

-- create policy "recipes_insert_authenticated"
-- on public.recipes for insert
-- with check (auth.uid() = created_by);

-- create policy "pairings_insert_authenticated"
-- on public.pairings for insert
-- with check (true);

---

## 5. API / Edge Functions
### 5.1 edge function: submit_review_and_enrich
目的：
- 未ログインなら拒否
- dish item を upsert（normalized_nameで一意化）
- recipes を insert（URLがあれば）
- drink_item_id は drink_category で取得
- pairing を upsert
- review を upsert（同一ユーザー同一pairingは1つ）
- LLMでタグ推定＆理由短文生成（投稿時のみ）
- 生成結果は items.tags / pairings.ai_reason_short 等に保存してキャッシュ

入力（JSON）
{
  "dishName": "ボロネーゼ",
  "recipeUrl": "https://example.com/...",
  "drinkCategory": "red" | "white" | "sparkling" | "rose",
  "rating": 1..5,
  "comment": "任意"
}

出力
{
  "dishItemId": "...",
  "pairingId": "...",
  "reviewId": "...",
  "aiReasonShort": "...",
  "dishTags": ["tomato", "umami", ...]
}

### 5.2 LLM利用ポリシー（コスト制御）
- LLMは投稿時のみ
- 既に dish の tags が埋まっている場合は再生成しない（必要なら低頻度で再計算）
- pairing.ai_reason_short も既にあれば再生成しない（レビューが増えたタイミングで再生成は後で）

### 5.3 AIプロンプト（固定語彙にマッピング）
- dishName, recipeUrl(任意) から tags を選ぶ
- drinkCategory から wine tags は最小（例：red→tannic候補、sparkling→fizzy/crisp等）を付けてもOK
- ai_reason_short は1〜2文、断定しすぎない

---

## 6. 画面 / UX
### 6.1 公開（ログイン不要）
- Home
  - 料理検索バー
  - 人気料理（レビュー数順）
  - 最近のレビュー
- Dish Search（料理名サジェスト）
- Dish Detail
  - 「合うワインタイプ」ランキング（UGC優先）
  - seed補完：レビュー数が少ない場合のみ seed を表示（ラベル「参考」）
  - CTA: 「この料理で投稿」

### 6.2 投稿（ログイン必須）
- Post（モーダルorページ）
  - dishName（必須）
  - recipeUrl（任意）
  - drinkCategory（必須）
  - rating（必須）
  - comment（任意）
  - submit → edge function呼び出し
- 未ログイン時は Auth modal（Google / Magic Link）

---

## 7. 集計ロジック（ランキング）
料理詳細で出すランキング：
- review平均（avg rating）
- review件数（count）
- まずUGCを優先して並べる
- 件数が閾値未満なら seed を補助として追加表示

SQLイメージ：
- dish_item_idでpairingsを取得
- pairingsに紐づくreviewsを集計して avg, count を出す
- drinkCategory別にまとめて表示（基本4カテゴリなのでUIも単純）

---

## 8. Seedデータの扱い（雛形）
- seedは pairings.seed_source に "kaggle" 等を入れる
- UIでは seed に「参考」ラベル
- UGCが一定数集まった料理は seed 表示を下げる or 非表示

---

## 9. 開発メモ / TODO
- 正規化（normalized_name）
  - dishNameを lower/trim/記号除去（日本語は簡易でOK：trim + 全角半角正規化程度）
- スパム対策
  - 投稿が増えて荒れてきたら rate limit / reCAPTCHA / moderation を検討
- 画像
  - Storage導入は後で（まずテキストレビュー優先）

---

## 10. Implementation plan (must follow this order)
1) Setup Next.js App Router + Tailwind
2) Setup Supabase project + env vars
3) Apply SQL schema + RLS
4) Implement Auth (Google + Magic Link)
5) Implement Edge Function submit_review_and_enrich (without LLM first)
6) Implement pages: Home -> Search -> Dish Detail -> Post
7) Add LLM enrichment in Edge Function
8) Seed pairings (optional)

---

## 11. Project file structure (required)
- app/
  - page.tsx
  - dishes/
    - page.tsx
    - [dishId]/
      - page.tsx
  - post/
    - page.tsx
  - login/
    - page.tsx
- components/
  - RatingStars.tsx
  - DishSearchInput.tsx
  - PairingCard.tsx
- services/
  - supabase/
    - client.ts
    - server.ts (optional)
  - api/
    - submitReview.ts
- supabase/
  - functions/
    - submit_review_and_enrich/
      - index.ts
- prompts/
  - enrich_pairing_reason.ts
  - dish_tagging.ts