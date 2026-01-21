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

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import * as path from "path";

// --- 設定 ---
const CSV_PATH = path.join(__dirname, "../data/wine_food_pairings.csv");
const MIN_QUALITY = 4; // Good/Excellent のみ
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
      VALID_CATEGORIES.includes(row.wine_category as typeof VALID_CATEGORIES[number]) &&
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

  // --- items (dish) の upsert ---
  console.log("\n--- Inserting dishes ---");
  const dishIdMap: Record<string, string> = {};

  for (const dishName of uniqueDishes) {
    const normalizedName = normalizeName(dishName);

    // 既存チェック
    const { data: existing } = await supabase
      .from("items")
      .select("id")
      .eq("type", "dish")
      .eq("normalized_name", normalizedName)
      .single();

    if (existing) {
      dishIdMap[dishName] = existing.id;
      continue;
    }

    // 新規挿入
    const { data: inserted, error: insertError } = await supabase
      .from("items")
      .insert({
        type: "dish",
        name: dishName,
        normalized_name: normalizedName,
        tags: [],
        meta: {},
      })
      .select("id")
      .single();

    if (insertError) {
      console.error(`Failed to insert dish "${dishName}":`, insertError.message);
      continue;
    }

    dishIdMap[dishName] = inserted.id;
  }
  console.log(`Dishes in map: ${Object.keys(dishIdMap).length}`);

  // --- pairings の upsert ---
  console.log("\n--- Inserting pairings ---");
  let insertedCount = 0;
  let skippedCount = 0;

  for (const row of filtered) {
    const dishId = dishIdMap[row.food_item];
    const drinkCategory = CATEGORY_MAP[row.wine_category];
    const drinkId = drinkCategory ? drinkIdMap[drinkCategory] : null;

    if (!dishId || !drinkId) {
      skippedCount++;
      continue;
    }

    // 既存チェック
    const { data: existingPairing } = await supabase
      .from("pairings")
      .select("id")
      .eq("dish_item_id", dishId)
      .eq("drink_item_id", drinkId)
      .single();

    if (existingPairing) {
      skippedCount++;
      continue;
    }

    // 新規挿入
    const { error: pairingError } = await supabase.from("pairings").insert({
      dish_item_id: dishId,
      drink_item_id: drinkId,
      ai_reason_short: row.description || null,
      seed_source: "kaggle",
    });

    if (pairingError) {
      console.error(`Failed to insert pairing:`, pairingError.message);
      skippedCount++;
      continue;
    }

    insertedCount++;
    if (insertedCount % 100 === 0) {
      console.log(`  Inserted: ${insertedCount}`);
    }
  }

  console.log(`\n=== Done ===`);
  console.log(`Pairings inserted: ${insertedCount}`);
  console.log(`Pairings skipped: ${skippedCount}`);
}

main().catch(console.error);
