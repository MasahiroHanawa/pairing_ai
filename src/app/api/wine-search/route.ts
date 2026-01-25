import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeWine } from "@/services/llm/openai";
import {
  normalizeWineName,
  getWineAnalysisFromCache,
  saveWineAnalysisToCache,
  findMatchingDishes,
  type DishRecommendation,
} from "@/services/db/wines";
import type { DrinkCategory } from "@/services/supabase/types";

const searchSchema = z.object({
  wineName: z.string().min(1, "ワイン名は必須です"),
});

export interface WineSearchResponse {
  wine: {
    displayName: string;
    wineType: DrinkCategory;
    characteristics: string[];
    description: string | null;
    pairingTags: string[];
  };
  recommendations: DishRecommendation[];
  fromCache: boolean;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = searchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "入力内容に問題があります",
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const { wineName } = parsed.data;
    const normalizedName = normalizeWineName(wineName);

    // キャッシュを確認
    const cached = await getWineAnalysisFromCache(normalizedName);

    if (cached) {
      // キャッシュヒット
      const recommendations = await findMatchingDishes(cached.pairing_tags);

      const response: WineSearchResponse = {
        wine: {
          displayName: cached.display_name,
          wineType: cached.wine_type,
          characteristics: cached.characteristics,
          description: cached.description,
          pairingTags: cached.pairing_tags,
        },
        recommendations,
        fromCache: true,
      };

      return NextResponse.json(response);
    }

    // キャッシュミス -> AI分析
    const analysis = await analyzeWine(wineName.trim());

    if (!analysis) {
      return NextResponse.json(
        {
          error: {
            code: "ANALYSIS_FAILED",
            message: "ワインの分析に失敗しました。別のワイン名でお試しください。",
          },
        },
        { status: 500 }
      );
    }

    // 分析結果をキャッシュに保存
    await saveWineAnalysisToCache({
      normalizedName,
      displayName: wineName.trim(),
      wineType: analysis.wineType,
      characteristics: analysis.characteristics,
      description: analysis.description,
      pairingTags: analysis.pairingTags,
      aiResponse: analysis as unknown as Record<string, unknown>,
    });

    // マッチする料理を検索
    const recommendations = await findMatchingDishes(analysis.pairingTags);

    const response: WineSearchResponse = {
      wine: {
        displayName: wineName.trim(),
        wineType: analysis.wineType,
        characteristics: analysis.characteristics,
        description: analysis.description,
        pairingTags: analysis.pairingTags,
      },
      recommendations,
      fromCache: false,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("Unexpected error:", err);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "予期しないエラーが発生しました",
        },
      },
      { status: 500 }
    );
  }
}
