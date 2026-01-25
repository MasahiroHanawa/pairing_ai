"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/services/supabase/client";
import type { User } from "@supabase/supabase-js";
import type { DrinkCategory } from "@/services/supabase/types";

const drinkCategories: { value: DrinkCategory; label: string; emoji: string }[] = [
  { value: "red", label: "赤ワイン", emoji: "🍷" },
  { value: "white", label: "白ワイン", emoji: "🥂" },
  { value: "sparkling", label: "スパークリング", emoji: "🍾" },
  { value: "rose", label: "ロゼ", emoji: "🌸" },
];

function PostForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialDish = searchParams.get("dish") ?? "";

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dishName, setDishName] = useState(initialDish);
  const [recipeUrl, setRecipeUrl] = useState("");
  const [drinkCategory, setDrinkCategory] = useState<DrinkCategory | "">("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  useEffect(() => {
    const supabase = createClient();
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      setLoading(false);
    };
    getUser();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!dishName.trim()) {
      setError("料理名を入力してください");
      return;
    }
    if (!drinkCategory) {
      setError("ワインタイプを選択してください");
      return;
    }
    if (rating === 0) {
      setError("評価を選択してください");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dishName: dishName.trim(),
          recipeUrl: recipeUrl.trim() || undefined,
          drinkCategory,
          rating,
          comment: comment.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error?.message ?? "投稿に失敗しました");
        setSubmitting(false);
        return;
      }

      router.push(`/dishes/${data.dishItemId}`);
    } catch {
      setError("ネットワークエラーが発生しました");
      setSubmitting(false);
    }
  };

  // ローディング中
  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500">読み込み中...</p>
      </main>
    );
  }

  // 未ログイン
  if (!user) {
    return (
      <main className="min-h-screen max-w-md mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">ログインが必要です</h1>
        <p className="text-gray-600 mb-6">
          レビューを投稿するにはログインしてください
        </p>
        <Link
          href="/login"
          className="inline-block px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
        >
          ログインする
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen max-w-xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">ペアリングを投稿</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 料理名 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            料理名 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={dishName}
            onChange={(e) => setDishName(e.target.value)}
            placeholder="例: ボロネーゼ、餃子、カレー"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
          />
        </div>

        {/* レシピURL */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            レシピURL（任意）
          </label>
          <input
            type="url"
            value={recipeUrl}
            onChange={(e) => setRecipeUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
          />
        </div>

        {/* ワインタイプ */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            ワインタイプ <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {drinkCategories.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setDrinkCategory(cat.value)}
                className={`p-3 border rounded-lg text-left transition-all ${
                  drinkCategory === cat.value
                    ? "border-purple-500 bg-purple-50"
                    : "border-gray-300 hover:border-purple-300"
                }`}
              >
                <span className="text-xl mr-2">{cat.emoji}</span>
                <span>{cat.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 評価 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            評価 <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={`text-3xl transition-colors ${
                  star <= rating ? "text-yellow-500" : "text-gray-300"
                } hover:text-yellow-400`}
              >
                ★
              </button>
            ))}
          </div>
        </div>

        {/* コメント */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            コメント（任意）
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="このペアリングについてのコメント"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none resize-none"
          />
        </div>

        {/* エラー */}
        {error && (
          <div className="p-4 bg-red-50 text-red-800 rounded-lg">{error}</div>
        )}

        {/* 送信ボタン */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
        >
          {submitting ? "投稿中..." : "投稿する"}
        </button>
      </form>
    </main>
  );
}

export default function PostPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex items-center justify-center">
          <p className="text-gray-500">読み込み中...</p>
        </main>
      }
    >
      <PostForm />
    </Suspense>
  );
}
