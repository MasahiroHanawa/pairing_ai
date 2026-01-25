"use client";

import { useState } from "react";
import { WineSearchInput } from "@/components/WineSearchInput";
import { WineInfoCard } from "@/components/WineInfoCard";
import { DishRecommendationCard } from "@/components/DishRecommendationCard";
import type { WineSearchResponse } from "@/app/api/wine-search/route";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: WineSearchResponse };

export default function WineSearchPage() {
  const [state, setState] = useState<State>({ status: "idle" });

  const handleSearch = async (wineName: string) => {
    setState({ status: "loading" });

    try {
      const response = await fetch("/api/wine-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wineName }),
      });

      const data = await response.json();

      if (!response.ok) {
        setState({
          status: "error",
          message: data.error?.message ?? "検索に失敗しました",
        });
        return;
      }

      setState({ status: "success", data: data as WineSearchResponse });
    } catch {
      setState({
        status: "error",
        message: "ネットワークエラーが発生しました",
      });
    }
  };

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-purple-50 to-white py-16 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-4xl font-bold mb-4 text-gray-900">
            ワインから料理を探す
          </h1>
          <p className="text-gray-600 mb-8">
            ワイン品種や銘柄名を入力すると、AIが特徴を分析して合う料理を提案します。
          </p>
          <div className="flex justify-center">
            <WineSearchInput
              onSearch={handleSearch}
              isLoading={state.status === "loading"}
            />
          </div>
        </div>
      </section>

      {/* Results Section */}
      <section className="max-w-5xl mx-auto px-4 py-12">
        {state.status === "loading" && (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600" />
            <p className="mt-4 text-gray-600">AIがワインを分析中...</p>
          </div>
        )}

        {state.status === "error" && (
          <div className="text-center py-12">
            <p className="text-red-600">{state.message}</p>
          </div>
        )}

        {state.status === "success" && (
          <div className="space-y-8">
            {/* Wine Info */}
            <WineInfoCard
              displayName={state.data.wine.displayName}
              wineType={state.data.wine.wineType}
              characteristics={state.data.wine.characteristics}
              description={state.data.wine.description}
              fromCache={state.data.fromCache}
            />

            {/* Recommendations */}
            <div>
              <h2 className="text-2xl font-bold mb-6">
                おすすめの料理
                {state.data.recommendations.length > 0 && (
                  <span className="text-gray-500 font-normal text-lg ml-2">
                    ({state.data.recommendations.length}件)
                  </span>
                )}
              </h2>

              {state.data.recommendations.length === 0 ? (
                <p className="text-gray-500">
                  マッチする料理が見つかりませんでした。
                  <br />
                  料理を投稿してペアリングデータを増やしましょう！
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {state.data.recommendations.map((dish) => (
                    <DishRecommendationCard
                      key={dish.dishId}
                      dishId={dish.dishId}
                      dishName={dish.dishName}
                      matchScore={dish.matchScore}
                      matchedTags={dish.matchedTags}
                      reviewCount={dish.reviewCount}
                      avgRating={dish.avgRating}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {state.status === "idle" && (
          <div className="text-center py-12 text-gray-500">
            <p>ワイン名を入力して検索してください</p>
            <p className="mt-2 text-sm">
              例：シャルドネ、ピノ・ノワール、カベルネ・ソーヴィニヨン
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
