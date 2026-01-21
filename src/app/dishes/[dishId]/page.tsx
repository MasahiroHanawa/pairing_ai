import Link from "next/link";
import { notFound } from "next/navigation";
import { getDishById } from "@/services/db/dishes";
import { getPairingsForDish } from "@/services/db/pairings";
import { PairingCard } from "@/components/PairingCard";

interface Props {
  params: Promise<{ dishId: string }>;
}

export default async function DishDetailPage({ params }: Props) {
  const { dishId } = await params;
  const dish = await getDishById(dishId);

  if (!dish) {
    notFound();
  }

  const pairings = await getPairingsForDish(dishId);

  return (
    <main className="min-h-screen max-w-3xl mx-auto px-4 py-8">
      {/* Breadcrumb */}
      <nav className="text-sm text-gray-500 mb-4">
        <Link href="/" className="hover:text-purple-600">
          ホーム
        </Link>
        <span className="mx-2">/</span>
        <Link href="/dishes" className="hover:text-purple-600">
          料理
        </Link>
        <span className="mx-2">/</span>
        <span className="text-gray-900">{dish.name}</span>
      </nav>

      {/* Dish Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">{dish.name}</h1>
        {dish.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {dish.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Wine Pairings */}
      <section className="mb-8">
        <h2 className="text-xl font-bold mb-4">合うワインタイプ</h2>

        {pairings.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg">
            <p className="text-gray-500 mb-4">
              まだペアリング情報がありません
            </p>
            <Link
              href={`/post?dish=${encodeURIComponent(dish.name)}`}
              className="inline-block px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              最初のレビューを投稿する
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {pairings.map((pairing) => (
              <PairingCard
                key={pairing.pairing_id}
                drinkCategory={pairing.drink_category}
                drinkName={pairing.drink_name}
                avgRating={pairing.avg_rating}
                reviewCount={pairing.review_count}
                aiReasonShort={pairing.ai_reason_short}
                isSeed={!!pairing.seed_source}
              />
            ))}
          </div>
        )}
      </section>

      {/* CTA */}
      <div className="text-center py-6 border-t border-gray-200">
        <Link
          href={`/post?dish=${encodeURIComponent(dish.name)}`}
          className="inline-block px-8 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium"
        >
          この料理でレビューを投稿する
        </Link>
      </div>
    </main>
  );
}
