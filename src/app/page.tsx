import Link from "next/link";
import { DishSearchInput } from "@/components/DishSearchInput";
import { getPopularDishes } from "@/services/db/dishes";

export default async function Home() {
  const popularDishes = await getPopularDishes(8);

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-purple-50 to-white py-16 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-4xl font-bold mb-4 text-gray-900">
            料理に合うワインを見つけよう
          </h1>
          <p className="text-gray-600 mb-8">
            自炊料理にぴったりのワインタイプを検索。みんなのレビューで最適なペアリングを発見。
          </p>
          <DishSearchInput />
        </div>
      </section>

      {/* Wine Search Section */}
      <section className="max-w-5xl mx-auto px-4 py-8">
        <Link
          href="/wine-search"
          className="block p-6 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-100 hover:border-purple-300 transition-all"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                ワインから料理を探す
              </h2>
              <p className="text-gray-600">
                ワイン品種を入力すると、AIが相性の良い料理を提案します
              </p>
            </div>
            <span className="text-purple-600 text-2xl">→</span>
          </div>
        </Link>
      </section>

      {/* Popular Dishes */}
      <section className="max-w-5xl mx-auto px-4 py-12">
        <h2 className="text-2xl font-bold mb-6">人気の料理</h2>

        {popularDishes.length === 0 ? (
          <p className="text-gray-500">
            まだ料理が登録されていません。最初の投稿者になりましょう！
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {popularDishes.map((dish) => (
              <Link
                key={dish.id}
                href={`/dishes/${dish.id}`}
                className="block p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:shadow-sm transition-all"
              >
                <h3 className="font-medium text-gray-900 mb-2">{dish.name}</h3>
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
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
