import Link from "next/link";

interface Props {
  dishId: string;
  dishName: string;
  matchScore: number;
  matchedTags: string[];
  reviewCount: number;
  avgRating: number | null;
}

const tagLabels: Record<string, string> = {
  sweet: "甘味",
  salty: "塩味",
  sour: "酸味",
  bitter: "苦味",
  umami: "旨味",
  light: "軽い",
  medium: "中程度",
  bold: "濃厚",
  fatty: "脂っこい",
  creamy: "クリーミー",
  spicy: "辛い",
  citrus: "柑橘",
  floral: "花の香り",
  herbal: "ハーブ",
  smoky: "スモーキー",
  woody: "ウッディ",
  roasted: "ロースト",
  crisp: "さっぱり",
  fried: "揚げ",
  grilled: "グリル",
  stewed: "煮込み",
  raw: "生",
  tomato: "トマト",
  dairy: "乳製品",
  seafood: "シーフード",
  red_meat: "赤身肉",
  chicken: "鶏肉",
  mushroom: "きのこ",
  garlic: "にんにく",
  onion: "玉ねぎ",
};

export function DishRecommendationCard({
  dishId,
  dishName,
  matchScore,
  matchedTags,
  reviewCount,
  avgRating,
}: Props) {
  const matchPercent = Math.round(matchScore * 100);

  return (
    <Link
      href={`/dishes/${dishId}`}
      className="block p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:shadow-sm transition-all"
    >
      <div className="flex items-start justify-between mb-2">
        <h3 className="font-medium text-gray-900">{dishName}</h3>
        <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-sm font-medium">
          {matchPercent}%
        </span>
      </div>

      <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
        {reviewCount > 0 ? (
          <>
            <span className="text-yellow-500">★</span>
            <span>{avgRating?.toFixed(1)}</span>
            <span>({reviewCount}件)</span>
          </>
        ) : (
          <span>レビューなし</span>
        )}
      </div>

      {matchedTags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {matchedTags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs"
            >
              {tagLabels[tag] ?? tag}
            </span>
          ))}
          {matchedTags.length > 4 && (
            <span className="px-2 py-0.5 text-gray-400 text-xs">
              +{matchedTags.length - 4}
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
