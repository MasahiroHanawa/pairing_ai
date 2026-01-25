import { createClient } from "@/services/supabase/server";
import type { DrinkCategory } from "@/services/supabase/types";

export interface PairingWithStats {
  pairing_id: string;
  drink_category: DrinkCategory;
  drink_name: string;
  ai_reason_short: string | null;
  seed_source: string | null;
  review_count: number;
  avg_rating: number | null;
}

/** 料理IDに紐づくペアリング情報を取得（ワインタイプ別に集計） */
export async function getPairingsForDish(dishId: string): Promise<PairingWithStats[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("pairings")
    .select(`
      id,
      ai_reason_short,
      seed_source,
      drink_item:drink_item_id (
        id,
        name,
        drink_category
      ),
      reviews (
        rating
      )
    `)
    .eq("dish_item_id", dishId);

  if (error) {
    console.error("getPairingsForDish error:", error);
    return [];
  }

  const result: PairingWithStats[] = (data ?? []).map((pairing) => {
    // Supabase のリレーションは配列で返される場合があるため対応
    type DrinkItemType = { id: string; name: string; drink_category: DrinkCategory };
    const drinkItemRaw = pairing.drink_item as DrinkItemType | DrinkItemType[] | null;
    const drinkItem = Array.isArray(drinkItemRaw) ? drinkItemRaw[0] : drinkItemRaw;

    const reviews = pairing.reviews as Array<{ rating: number }> | null;

    const ratings = reviews?.map((r) => r.rating) ?? [];
    const review_count = ratings.length;
    const avg_rating = review_count > 0
      ? ratings.reduce((a, b) => a + b, 0) / review_count
      : null;

    return {
      pairing_id: pairing.id,
      drink_category: drinkItem?.drink_category ?? "red",
      drink_name: drinkItem?.name ?? "Unknown",
      ai_reason_short: pairing.ai_reason_short,
      seed_source: pairing.seed_source,
      review_count,
      avg_rating,
    };
  });

  // 平均評価で降順ソート（レビューがないものは末尾）
  return result.sort((a, b) => {
    if (a.avg_rating === null && b.avg_rating === null) return 0;
    if (a.avg_rating === null) return 1;
    if (b.avg_rating === null) return -1;
    return b.avg_rating - a.avg_rating;
  });
}
