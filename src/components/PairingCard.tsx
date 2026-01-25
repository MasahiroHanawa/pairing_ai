import type { DrinkCategory } from "@/services/supabase/types";

interface Props {
  drinkCategory: DrinkCategory;
  drinkName: string;
  avgRating: number | null;
  reviewCount: number;
  aiReasonShort: string | null;
  isSeed: boolean;
}

const categoryColors: Record<DrinkCategory, string> = {
  red: "bg-red-100 text-red-800 border-red-200",
  white: "bg-yellow-50 text-yellow-800 border-yellow-200",
  sparkling: "bg-amber-50 text-amber-800 border-amber-200",
  rose: "bg-pink-100 text-pink-800 border-pink-200",
};

const categoryEmoji: Record<DrinkCategory, string> = {
  red: "🍷",
  white: "🥂",
  sparkling: "🍾",
  rose: "🌸",
};

export function PairingCard({
  drinkCategory,
  drinkName,
  avgRating,
  reviewCount,
  aiReasonShort,
  isSeed,
}: Props) {
  return (
    <div
      className={`p-4 rounded-lg border ${categoryColors[drinkCategory]} transition-all hover:shadow-sm`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xl">{categoryEmoji[drinkCategory]}</span>
          <span className="font-medium">{drinkName}</span>
        </div>
        {isSeed && (
          <span className="text-xs px-2 py-0.5 bg-gray-200 text-gray-600 rounded">
            参考
          </span>
        )}
      </div>

      {reviewCount > 0 ? (
        <div className="flex items-center gap-2 text-sm mb-2">
          <span className="text-yellow-600">★ {avgRating?.toFixed(1)}</span>
          <span className="text-gray-500">({reviewCount}件のレビュー)</span>
        </div>
      ) : (
        <p className="text-sm text-gray-500 mb-2">まだレビューがありません</p>
      )}

      {aiReasonShort && (
        <p className="text-sm text-gray-700">{aiReasonShort}</p>
      )}
    </div>
  );
}
