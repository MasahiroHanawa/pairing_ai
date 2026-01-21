import { createClient } from "@/services/supabase/server";
import type { ItemRow } from "@/services/supabase/types";

export interface DishWithStats extends ItemRow {
  review_count: number;
  avg_rating: number | null;
}

/** 人気の料理を取得（レビュー数順） */
export async function getPopularDishes(limit = 10): Promise<DishWithStats[]> {
  const supabase = await createClient();

  // pairingsを経由してreview数を集計
  const { data, error } = await supabase
    .from("items")
    .select(`
      *,
      pairings!pairings_dish_item_id_fkey (
        reviews (
          rating
        )
      )
    `)
    .eq("type", "dish")
    .limit(limit);

  if (error) {
    console.error("getPopularDishes error:", error);
    return [];
  }

  // 集計処理
  const dishesWithStats: DishWithStats[] = (data ?? []).map((dish) => {
    const allRatings: number[] = [];
    const pairings = dish.pairings as Array<{ reviews: Array<{ rating: number }> }> | null;

    if (pairings) {
      for (const pairing of pairings) {
        if (pairing.reviews) {
          for (const review of pairing.reviews) {
            allRatings.push(review.rating);
          }
        }
      }
    }

    const review_count = allRatings.length;
    const avg_rating = review_count > 0
      ? allRatings.reduce((a, b) => a + b, 0) / review_count
      : null;

    return {
      id: dish.id,
      type: dish.type,
      name: dish.name,
      normalized_name: dish.normalized_name,
      drink_category: dish.drink_category,
      tags: dish.tags,
      meta: dish.meta,
      created_by: dish.created_by,
      created_at: dish.created_at,
      review_count,
      avg_rating,
    };
  });

  // レビュー数で降順ソート
  return dishesWithStats.sort((a, b) => b.review_count - a.review_count);
}

/** 料理を名前で検索（曖昧検索） */
export async function searchDishes(query: string, limit = 20): Promise<ItemRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("type", "dish")
    .ilike("name", `%${query}%`)
    .limit(limit);

  if (error) {
    console.error("searchDishes error:", error);
    return [];
  }

  return data ?? [];
}

/** 料理をIDで取得 */
export async function getDishById(id: string): Promise<ItemRow | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .eq("type", "dish")
    .single();

  if (error) {
    console.error("getDishById error:", error);
    return null;
  }

  return data;
}
