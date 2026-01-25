/**
 * Kaggle データセットから seed データを投入するスクリプト
 *
 * 使い方:
 *   npx tsx scripts/seed-kaggle.ts
 *
 * 必要な環境変数:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import * as dotenv from "dotenv";
import * as path from "path";

// .env.local を読み込み
dotenv.config({ path: path.join(__dirname, "../.env.local") });

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";

// --- 設定 ---
const CSV_PATH = path.join(__dirname, "../data/wine_food_pairings.csv");
const MIN_QUALITY = 4; // Good/Excellent のみ
const BATCH_SIZE = 500;
const VALID_CATEGORIES = ["Red", "White", "Sparkling", "Rosé"] as const;
const CATEGORY_MAP: Record<string, "red" | "white" | "sparkling" | "rose"> = {
  Red: "red",
  White: "white",
  Sparkling: "sparkling",
  Rosé: "rose",
};

// --- Supabase クライアント ---
function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error("Missing env vars: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    process.exit(1);
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// --- CSV パース ---
interface CsvRow {
  wine_type: string;
  wine_category: string;
  food_item: string;
  food_category: string;
  cuisine: string;
  pairing_quality: number;
  quality_label: string;
  description: string;
}

function parseCsv(filePath: string): CsvRow[] {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n").filter((line) => line.trim());
  const headers = lines[0].split(",");

  return lines.slice(1).map((line) => {
    const values = line.split(",");
    const row: Record<string, string | number> = {};
    headers.forEach((header, i) => {
      row[header] = values[i] ?? "";
    });
    row.pairing_quality = parseInt(row.pairing_quality as string, 10) || 0;
    return row as unknown as CsvRow;
  });
}

// --- 正規化 ---
function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g, "")
    .replace(/\s+/g, "_");
}

// --- メイン処理 ---
async function main() {
  console.log("=== Kaggle Seed Import ===\n");

  // CSV 読み込み
  console.log(`Reading CSV: ${CSV_PATH}`);
  const rows = parseCsv(CSV_PATH);
  console.log(`Total rows: ${rows.length}`);

  // フィルタ
  const filtered = rows.filter(
    (row) =>
      VALID_CATEGORIES.includes(row.wine_category as (typeof VALID_CATEGORIES)[number]) &&
      row.pairing_quality >= MIN_QUALITY
  );
  console.log(`Filtered rows (quality >= ${MIN_QUALITY}, 4 categories): ${filtered.length}\n`);

  // 料理名をユニーク化
  const uniqueDishes = [...new Set(filtered.map((r) => r.food_item))];
  console.log(`Unique dishes: ${uniqueDishes.length}`);

  // Supabase 接続
  const supabase = getSupabaseAdmin();

  // drink items を取得（red, white, sparkling, rose）
  const { data: drinkItems, error: drinkError } = await supabase
    .from("items")
    .select("id, drink_category")
    .eq("type", "drink");

  if (drinkError || !drinkItems) {
    console.error("Failed to fetch drink items:", drinkError);
    process.exit(1);
  }

  const drinkIdMap: Record<string, string> = {};
  for (const item of drinkItems) {
    if (item.drink_category) {
      drinkIdMap[item.drink_category] = item.id;
    }
  }
  console.log("Drink items loaded:", Object.keys(drinkIdMap).join(", "));

  // --- items (dish) のバッチ挿入 ---
  console.log("\n--- Inserting dishes (batch) ---");

  // 既存の dish を取得
  const { data: existingDishes } = await supabase
    .from("items")
    .select("id, normalized_name")
    .eq("type", "dish");

  const existingDishMap: Record<string, string> = {};
  for (const d of existingDishes ?? []) {
    existingDishMap[d.normalized_name] = d.id;
  }
  console.log(`Existing dishes in DB: ${Object.keys(existingDishMap).length}`);

  // 新規 dish を準備
  const newDishes: { type: "dish"; name: string; normalized_name: string; tags: string[]; meta: object }[] = [];
  for (const dishName of uniqueDishes) {
    const normalizedName = normalizeName(dishName);
    if (!existingDishMap[normalizedName]) {
      newDishes.push({
        type: "dish",
        name: dishName,
        normalized_name: normalizedName,
        tags: [],
        meta: {},
      });
    }
  }
  console.log(`New dishes to insert: ${newDishes.length}`);

  // バッチ挿入
  for (let i = 0; i < newDishes.length; i += BATCH_SIZE) {
    const batch = newDishes.slice(i, i + BATCH_SIZE);
    const { data: inserted, error } = await supabase.from("items").insert(batch).select("id, normalized_name");

    if (error) {
      console.error(`Batch insert error:`, error.message);
      continue;
    }

    for (const d of inserted ?? []) {
      existingDishMap[d.normalized_name] = d.id;
    }
    console.log(`  Inserted batch ${Math.floor(i / BATCH_SIZE) + 1}: ${batch.length} dishes`);
  }

  // dishIdMap を作成
  const dishIdMap: Record<string, string> = {};
  for (const dishName of uniqueDishes) {
    const normalizedName = normalizeName(dishName);
    const id = existingDishMap[normalizedName];
    if (id) {
      dishIdMap[dishName] = id;
    }
  }
  console.log(`Dishes in map: ${Object.keys(dishIdMap).length}`);

  // --- pairings のユニーク化とバッチ挿入 ---
  console.log("\n--- Inserting pairings (batch) ---");

  // 既存の pairings を取得
  const { data: existingPairings } = await supabase.from("pairings").select("dish_item_id, drink_item_id");

  const existingPairingSet = new Set<string>();
  for (const p of existingPairings ?? []) {
    existingPairingSet.add(`${p.dish_item_id}:${p.drink_item_id}`);
  }
  console.log(`Existing pairings in DB: ${existingPairingSet.size}`);

  // ユニークなペアリングを準備（料理×ワインタイプの組み合わせごとに1つ）
  const pairingMap: Map<string, { dish_item_id: string; drink_item_id: string; ai_reason_short: string | null; seed_source: string }> = new Map();

  for (const row of filtered) {
    const dishId = dishIdMap[row.food_item];
    const drinkCategory = CATEGORY_MAP[row.wine_category];
    const drinkId = drinkCategory ? drinkIdMap[drinkCategory] : null;

    if (!dishId || !drinkId) continue;

    const key = `${dishId}:${drinkId}`;

    // 既存のペアリングはスキップ
    if (existingPairingSet.has(key)) continue;

    // まだ追加されていない場合のみ追加
    if (!pairingMap.has(key)) {
      pairingMap.set(key, {
        dish_item_id: dishId,
        drink_item_id: drinkId,
        ai_reason_short: row.description || null,
        seed_source: "kaggle",
      });
    }
  }

  const newPairings = Array.from(pairingMap.values());
  console.log(`New pairings to insert: ${newPairings.length}`);

  // バッチ挿入
  let insertedCount = 0;
  for (let i = 0; i < newPairings.length; i += BATCH_SIZE) {
    const batch = newPairings.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from("pairings").insert(batch);

    if (error) {
      console.error(`Batch insert error:`, error.message);
      continue;
    }

    insertedCount += batch.length;
    console.log(`  Inserted batch ${Math.floor(i / BATCH_SIZE) + 1}: ${batch.length} pairings (total: ${insertedCount})`);
  }

  console.log(`\n=== Done ===`);
  console.log(`Pairings inserted: ${insertedCount}`);
}

main().catch(console.error);
