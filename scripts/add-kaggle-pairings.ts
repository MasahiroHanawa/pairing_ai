/**
 * 不足しているKaggle pairingsを追加するスクリプト
 */

import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.join(__dirname, "../.env.local") });

import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";

const CATEGORY_MAP: Record<string, string> = {
  Red: "red",
  White: "white",
  Sparkling: "sparkling",
  Rosé: "rose",
};

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/g, "")
    .replace(/\s+/g, "_");
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    console.error("Missing env vars");
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // CSV読み込み
  const content = fs.readFileSync(path.join(__dirname, "../data/wine_food_pairings.csv"), "utf-8");
  const lines = content.split("\n").filter((l) => l.trim());
  const rows = lines.slice(1).map((line) => {
    const values = line.split(",");
    return {
      wine_category: values[1],
      food_item: values[2],
      pairing_quality: parseInt(values[5], 10) || 0,
      description: values[7] || "",
    };
  });

  const VALID = ["Red", "White", "Sparkling", "Rosé"];
  const filtered = rows.filter((r) => VALID.includes(r.wine_category) && r.pairing_quality >= 4);

  console.log("Filtered CSV rows:", filtered.length);

  // DBから取得
  const { data: dishes } = await supabase.from("items").select("id, normalized_name").eq("type", "dish");
  const { data: drinks } = await supabase.from("items").select("id, drink_category").eq("type", "drink");
  const { data: pairings } = await supabase.from("pairings").select("dish_item_id, drink_item_id");

  const dishMap: Record<string, string> = {};
  dishes?.forEach((d) => (dishMap[d.normalized_name] = d.id));

  const drinkMap: Record<string, string> = {};
  drinks?.forEach((d) => {
    if (d.drink_category) drinkMap[d.drink_category] = d.id;
  });

  const existingSet = new Set<string>();
  pairings?.forEach((p) => existingSet.add(p.dish_item_id + ":" + p.drink_item_id));

  console.log("Existing pairings:", existingSet.size);

  // 追加可能なペアリングを収集
  const newPairings: { dish_item_id: string; drink_item_id: string; ai_reason_short: string | null; seed_source: string }[] = [];
  const seen = new Set<string>();

  for (const row of filtered) {
    const normalizedName = normalizeName(row.food_item);
    const dishId = dishMap[normalizedName];
    const drinkCategory = CATEGORY_MAP[row.wine_category];
    const drinkId = drinkCategory ? drinkMap[drinkCategory] : null;

    if (!dishId || !drinkId) continue;

    const key = dishId + ":" + drinkId;
    if (existingSet.has(key) || seen.has(key)) continue;

    seen.add(key);
    newPairings.push({
      dish_item_id: dishId,
      drink_item_id: drinkId,
      ai_reason_short: row.description || null,
      seed_source: "kaggle",
    });
  }

  console.log("New pairings to add:", newPairings.length);

  if (newPairings.length > 0) {
    const { error } = await supabase.from("pairings").insert(newPairings);
    if (error) {
      console.error("Insert error:", error.message);
    } else {
      console.log("Successfully inserted", newPairings.length, "new pairings!");
    }
  } else {
    console.log("All pairings already exist.");
  }
}

main().catch(console.error);
