import type { DrinkCategory } from "@/services/supabase/types";

interface Props {
  displayName: string;
  wineType: DrinkCategory;
  characteristics: string[];
  description: string | null;
  fromCache: boolean;
}

const typeLabels: Record<DrinkCategory, string> = {
  red: "赤ワイン",
  white: "白ワイン",
  sparkling: "スパークリング",
  rose: "ロゼ",
};

const typeColors: Record<DrinkCategory, string> = {
  red: "bg-red-100 text-red-800 border-red-300",
  white: "bg-yellow-50 text-yellow-800 border-yellow-300",
  sparkling: "bg-amber-50 text-amber-800 border-amber-300",
  rose: "bg-pink-100 text-pink-800 border-pink-300",
};

const characteristicLabels: Record<string, string> = {
  fruity: "フルーティー",
  citrus: "柑橘系",
  floral: "花の香り",
  herbal: "ハーブ",
  spicy: "スパイシー",
  oaky: "オーク",
  tannic: "タンニン",
  acidic: "酸味",
  crisp: "キレ",
  smooth: "なめらか",
  bold: "しっかり",
  light: "軽やか",
  dry: "辛口",
  sweet: "甘口",
  mineral: "ミネラル",
};

export function WineInfoCard({
  displayName,
  wineType,
  characteristics,
  description,
  fromCache,
}: Props) {
  return (
    <div className={`p-6 rounded-lg border-2 ${typeColors[wineType]}`}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">{displayName}</h2>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-white/50 rounded-full text-sm font-medium">
            {typeLabels[wineType]}
          </span>
          {fromCache && (
            <span className="px-2 py-0.5 bg-gray-200 text-gray-600 rounded text-xs">
              キャッシュ
            </span>
          )}
        </div>
      </div>

      {description && (
        <p className="text-gray-700 mb-4">{description}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {characteristics.map((char) => (
          <span
            key={char}
            className="px-3 py-1 bg-white/70 rounded-full text-sm"
          >
            {characteristicLabels[char] ?? char}
          </span>
        ))}
      </div>
    </div>
  );
}
