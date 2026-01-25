import { createClient } from "@/services/supabase/server";
import type { WineAnalysisRow, DrinkCategory } from "@/services/supabase/types";

/** ワイン名を正規化 */
export function normalizeWineName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_]/gu, "");
}

/** キャッシュからワイン分析結果を取得 */
export async function getWineAnalysisFromCache(
  normalizedName: string
): Promise<WineAnalysisRow | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("wine_analysis_cache")
    .select("*")
    .eq("normalized_name", normalizedName)
    .single();

  if (error || !data) {
    return null;
  }

  return data as WineAnalysisRow;
}

/** ワイン分析結果をキャッシュに保存 */
export async function saveWineAnalysisToCache(params: {
  normalizedName: string;
  displayName: string;
  wineType: DrinkCategory;
  characteristics: string[];
  description: string | null;
  pairingTags: string[];
  aiResponse: Record<string, unknown>;
}): Promise<WineAnalysisRow | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("wine_analysis_cache")
    .insert({
      normalized_name: params.normalizedName,
      display_name: params.displayName,
      wine_type: params.wineType,
      characteristics: params.characteristics,
      description: params.description,
      pairing_tags: params.pairingTags,
      ai_response: params.aiResponse,
    })
    .select()
    .single();

  if (error) {
    console.error("saveWineAnalysisToCache error:", error);
    return null;
  }

  return data as WineAnalysisRow;
}

export interface DishRecommendation {
  dishId: string;
  dishName: string;
  matchScore: number;
  matchedTags: string[];
  reviewCount: number;
  avgRating: number | null;
}

/** ペアリングタグに基づいて相性の良い料理を検索 */
export async function findMatchingDishes(
  pairingTags: string[],
  limit = 10
): Promise<DishRecommendation[]> {
  const supabase = await createClient();

  // 料理を全て取得（タグ付き）
  const { data, error } = await supabase
    .from("items")
    .select(`
      id,
      name,
      tags,
      pairings!pairings_dish_item_id_fkey (
        reviews (
          rating
        )
      )
    `)
    .eq("type", "dish");

  if (error || !data) {
    console.error("findMatchingDishes error:", error);
    return [];
  }

  // タグのマッチングスコアを計算
  const recommendations: DishRecommendation[] = data
    .map((dish) => {
      const dishTags = (dish.tags as string[]) ?? [];
      const matchedTags = dishTags.filter((t) => pairingTags.includes(t));
      const matchScore = pairingTags.length > 0
        ? matchedTags.length / pairingTags.length
        : 0;

      // レビュー情報を集計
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

      const reviewCount = allRatings.length;
      const avgRating = reviewCount > 0
        ? allRatings.reduce((a, b) => a + b, 0) / reviewCount
        : null;

      return {
        dishId: dish.id as string,
        dishName: dish.name as string,
        matchScore,
        matchedTags,
        reviewCount,
        avgRating,
      };
    })
    .filter((r) => r.matchScore > 0)
    .sort((a, b) => {
      // まずマッチスコアでソート、同じなら評価でソート
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      if (a.avgRating === null && b.avgRating === null) return 0;
      if (a.avgRating === null) return 1;
      if (b.avgRating === null) return -1;
      return b.avgRating - a.avgRating;
    })
    .slice(0, limit);

  return recommendations;
}
