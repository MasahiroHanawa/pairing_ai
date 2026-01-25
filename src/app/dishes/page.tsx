import Link from "next/link";
import { DishSearchInput } from "@/components/DishSearchInput";
import { searchDishes, getPopularDishes, type DishWithStats } from "@/services/db/dishes";
import type { ItemRow } from "@/services/supabase/types";

interface Props {
  searchParams: Promise<{ q?: string }>;
}

function isDishWithStats(dish: ItemRow | DishWithStats): dish is DishWithStats {
  return "review_count" in dish;
}

export default async function DishesPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = q?.trim() ?? "";

  const dishes: (ItemRow | DishWithStats)[] = query
    ? await searchDishes(query)
    : await getPopularDishes(20);

  return (
    <main className="min-h-screen max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">
        {query ? `「${query}」の検索結果` : "料理を探す"}
      </h1>

      <div className="mb-8">
        <DishSearchInput />
      </div>

      {dishes.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">
            {query
              ? `「${query}」に一致する料理が見つかりませんでした`
              : "まだ料理が登録されていません"}
          </p>
          <Link
            href="/post"
            className="inline-block px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
          >
            最初の投稿をする
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {dishes.map((dish) => (
            <Link
              key={dish.id}
              href={`/dishes/${dish.id}`}
              className="block p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:shadow-sm transition-all"
            >
              <h3 className="font-medium text-gray-900 mb-2">{dish.name}</h3>
              {isDishWithStats(dish) && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  {dish.review_count > 0 ? (
                    <>
                      <span className="text-yellow-500">★</span>
                      <span>{dish.avg_rating?.toFixed(1)}</span>
                      <span>({dish.review_count}件)</span>
                    </>
                  ) : (
                    <span>レビューなし</span>
                  )}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
