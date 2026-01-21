import { NextResponse } from "next/server";
import { createClient } from "@/services/supabase/server";
import { z } from "zod";
import { generateDishTags, generatePairingReason } from "@/services/llm/openai";

const WINE_TYPE_NAMES: Record<string, string> = {
  red: "赤ワイン",
  white: "白ワイン",
  sparkling: "スパークリングワイン",
  rose: "ロゼワイン",
};

const reviewSchema = z.object({
  dishName: z.string().min(1, "料理名は必須です"),
  recipeUrl: z.string().url().optional().or(z.literal("")),
  drinkCategory: z.enum(["red", "white", "sparkling", "rose"]),
  rating: z.number().int().min(1).max(5),
  comment: z.string().optional(),
});

/** 料理名を正規化 */
function normalizeDishName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_]/gu, "");
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    // 認証チェック
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "ログインが必要です" } },
        { status: 401 }
      );
    }

    // リクエストボディをパース
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "入力内容に問題があります", details: parsed.error.flatten() } },
        { status: 400 }
      );
    }

    const { dishName, recipeUrl, drinkCategory, rating, comment } = parsed.data;
    const normalizedName = normalizeDishName(dishName);

    // 1. dish item を upsert
    const { data: existingDishes } = await supabase
      .from("items")
      .select("id, tags")
      .eq("type", "dish")
      .eq("normalized_name", normalizedName)
      .limit(1);

    let dishItemId: string;
    let dishTags: string[] = [];
    let isNewDish = false;

    if (existingDishes && existingDishes.length > 0) {
      dishItemId = existingDishes[0].id;
      dishTags = (existingDishes[0].tags as string[]) ?? [];
    } else {
      isNewDish = true;
      const { data: newDish, error: dishError } = await supabase
        .from("items")
        .insert({
          type: "dish" as const,
          name: dishName.trim(),
          normalized_name: normalizedName,
          drink_category: null,
          tags: [],
          meta: {},
          created_by: user.id,
        })
        .select("id")
        .single();

      if (dishError || !newDish) {
        console.error("Failed to create dish:", dishError);
        return NextResponse.json(
          { error: { code: "DB_ERROR", message: "料理の登録に失敗しました" } },
          { status: 500 }
        );
      }
      dishItemId = newDish.id;
    }

    // 2. 新規dishまたはタグがない場合、LLMでタグを生成
    if (isNewDish || dishTags.length === 0) {
      const generatedTags = await generateDishTags(dishName.trim());
      if (generatedTags.length > 0) {
        dishTags = generatedTags;
        await supabase
          .from("items")
          .update({ tags: generatedTags })
          .eq("id", dishItemId);
      }
    }

    // 3. recipe を insert（URLがあれば）
    if (recipeUrl && recipeUrl.trim() !== "") {
      await supabase.from("recipes").insert({
        dish_item_id: dishItemId,
        source_url: recipeUrl.trim(),
        created_by: user.id,
      });
    }

    // 4. drink_item_id を取得
    const { data: drinkItems, error: drinkError } = await supabase
      .from("items")
      .select("id")
      .eq("type", "drink")
      .eq("drink_category", drinkCategory)
      .limit(1);

    if (drinkError || !drinkItems || drinkItems.length === 0) {
      console.error("Failed to find drink item:", drinkError);
      return NextResponse.json(
        { error: { code: "DB_ERROR", message: "ワインタイプの取得に失敗しました" } },
        { status: 500 }
      );
    }

    const drinkItemId = drinkItems[0].id;

    // 5. pairing を upsert
    const { data: existingPairings } = await supabase
      .from("pairings")
      .select("id, ai_reason_short")
      .eq("dish_item_id", dishItemId)
      .eq("drink_item_id", drinkItemId)
      .limit(1);

    let pairingId: string;
    let aiReasonShort: string | null = null;
    let isNewPairing = false;

    if (existingPairings && existingPairings.length > 0) {
      pairingId = existingPairings[0].id;
      aiReasonShort = existingPairings[0].ai_reason_short as string | null;
    } else {
      isNewPairing = true;
      const { data: newPairing, error: pairingError } = await supabase
        .from("pairings")
        .insert({
          dish_item_id: dishItemId,
          drink_item_id: drinkItemId,
          ai_reason: {},
          ai_reason_tags: [],
        })
        .select("id")
        .single();

      if (pairingError || !newPairing) {
        console.error("Failed to create pairing:", pairingError);
        return NextResponse.json(
          { error: { code: "DB_ERROR", message: "ペアリングの登録に失敗しました" } },
          { status: 500 }
        );
      }
      pairingId = newPairing.id;
    }

    // 6. 新規pairingまたは理由がない場合、LLMで理由を生成
    if (isNewPairing || !aiReasonShort) {
      const wineTypeName = WINE_TYPE_NAMES[drinkCategory] ?? drinkCategory;
      const generatedReason = await generatePairingReason(
        dishName.trim(),
        wineTypeName,
        dishTags
      );
      if (generatedReason) {
        aiReasonShort = generatedReason;
        await supabase
          .from("pairings")
          .update({
            ai_reason_short: generatedReason,
            ai_reason_tags: dishTags,
          })
          .eq("id", pairingId);
      }
    }

    // 7. review を upsert（同一ユーザー同一pairingは1つ）
    const { data: existingReviews } = await supabase
      .from("reviews")
      .select("id")
      .eq("user_id", user.id)
      .eq("pairing_id", pairingId)
      .limit(1);

    let reviewId: string;

    if (existingReviews && existingReviews.length > 0) {
      const { error: updateError } = await supabase
        .from("reviews")
        .update({ rating, comment: comment ?? null })
        .eq("id", existingReviews[0].id);

      if (updateError) {
        console.error("Failed to update review:", updateError);
        return NextResponse.json(
          { error: { code: "DB_ERROR", message: "レビューの更新に失敗しました" } },
          { status: 500 }
        );
      }
      reviewId = existingReviews[0].id;
    } else {
      const { data: newReview, error: reviewError } = await supabase
        .from("reviews")
        .insert({
          user_id: user.id,
          pairing_id: pairingId,
          rating,
          comment: comment ?? null,
        })
        .select("id")
        .single();

      if (reviewError || !newReview) {
        console.error("Failed to create review:", reviewError);
        return NextResponse.json(
          { error: { code: "DB_ERROR", message: "レビューの投稿に失敗しました" } },
          { status: 500 }
        );
      }
      reviewId = newReview.id;
    }

    return NextResponse.json({
      dishItemId,
      pairingId,
      reviewId,
      aiReasonShort,
      dishTags,
    });
  } catch (err) {
    console.error("Unexpected error:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "予期しないエラーが発生しました" } },
      { status: 500 }
    );
  }
}
