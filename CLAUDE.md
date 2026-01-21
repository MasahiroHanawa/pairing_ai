# Claude Code Rules (Project Engineering Standard)

## 0. 最優先ルール
- 既存コードのスタイル・規約を最優先で踏襲する（勝手に流儀を変えない）
- 変更は「小さく・局所的に」。無関係なリファクタを混ぜない
- 1コミット/1PRは「1目的」。関係ない修正（整形・命名変更・import整理）を混ぜない
- 不要な抽象化・過剰な設計はしない（MVPの速度優先）

## 1. TypeScript / React の規約
- TypeScriptは strict 前提で書く。`any` は禁止（やむを得ない場合は理由コメント付きで `unknown` を使う）
- すべての外部入力（フォーム/URL/Edge Functionレスポンス）は zod でバリデーションする
- UIとデータ取得ロジックを分離する（hooks / services）
- コンポーネントは小さく。複雑化したら分割する

### 命名
- コンポーネント: PascalCase
- 関数/変数: camelCase
- 定数: UPPER_SNAKE_CASE（本当に定数のときだけ）
- DB row型: `ItemRow`, `ReviewRow` のように明示

## 2. データアクセス（Supabase）
- supabaseクライアントを直に各所でnewしない。単一のクライアントを共有する
- DBアクセスは `services/db/*` に集約する（UIから生SQLを直接書かない）
- クエリ結果の null/empty を必ず扱う（表示崩れ防止）
- RLSを破らない設計を維持する（クライアントで権限回避しない）

## 3. Edge Function / サーバー処理
- items/pairings の作成・正規化・AI処理は Edge Function に集約する
- 重要：LLMは「投稿時のみ」。検索や表示でLLMを呼ばない（コスト爆発防止）
- LLM結果は必ずDBに保存してキャッシュし、同一入力で再生成しない
- Edge Functionは「入力/出力スキーマ（zod）」を必ず持つ

## 4. AIプロンプトの規約
- タグは固定語彙のみから選ぶ（自由生成させない）
- 理由文は1〜2文、断定しすぎない（好みの差があるため）
- プロンプトは `prompts/*` に置き、コード中にベタ書きしない
- 生成物は `ai_reason_short` と `tags` に保存し、再利用する

## 5. エラーハンドリング
- 例外を握り潰さない
- ユーザーに見せるメッセージ（UI用）とログ（開発用）を分離する
- Edge FunctionはHTTPステータスとエラーJSONを統一する
  - { "error": { "code": "...", "message": "...", "details"?: ... } }

## 6. テスト / 品質
- 重要ロジック（正規化、集計、入力バリデーション）はユニットテストを書く
- UIは最低限、主要導線（検索→詳細→投稿）が壊れないことを確認する
- Lint/Format（ESLint/Prettier）に従う。自動整形以外の手修正を入れない

## 7. セキュリティ
- 秘密情報（APIキー等）をコミットしない
- フロントには OpenAI API Key を置かない（Edge Function側のみ）
- Supabase anon key は公開可だが、service_role key は絶対に公開しない

## 8. 実装の進め方（優先順位）
1) DB（SQL + RLS）を先に整備
2) Auth（投稿時ログイン）導線
3) Edge Function（submit_review_and_enrich）
4) 画面：Home / Search / Dish Detail / Post
5) seed投入 & 表示の補完ロジック

## 9. 出力の期待
- 変更点の要約、影響範囲、手動テスト手順を必ず書く
- 追加したファイル/エンドポイント/環境変数を明記する

## UI分岐（if地獄防止）
- JSX内での深いネストifは禁止。基本は guard clause（早期return）で状態を分ける
  - loading / error / empty / ready の4状態に寄せる
- JSX内で条件演算子のネストが2段以上になったら分離する
  - `renderXxx()` への切り出し、または `<XxxSection />` コンポーネント化
- 表示の分岐ロジック（例：UGC不足時seed補完）はUIに書かず、`services/*` で view model に整形してから渡す
