import { DISH_TAGS } from "./tags";

/** ワイン分析用の固定語彙タグ */
export const WINE_CHARACTERISTICS = [
  "fruity",
  "citrus",
  "floral",
  "herbal",
  "spicy",
  "oaky",
  "tannic",
  "acidic",
  "crisp",
  "smooth",
  "bold",
  "light",
  "dry",
  "sweet",
  "mineral",
] as const;

export type WineCharacteristic = (typeof WINE_CHARACTERISTICS)[number];

const wineCharacteristicsStr = WINE_CHARACTERISTICS.join(", ");
const pairingTagsStr = DISH_TAGS.join(", ");

export function buildWineAnalysisPrompt(wineName: string): string {
  return `あなたはワインと料理のペアリングに精通した熟練ソムリエです。

以下のワイン品種/銘柄名から、その特徴と本当に相性の良い料理を分析してください。

【ワイン名】
${wineName}

【出力形式】
以下のJSON形式で出力してください。他の説明は不要です。

{
  "wineType": "red" | "white" | "sparkling" | "rose",
  "characteristics": ["${wineCharacteristicsStr}" から3〜5個選択],
  "description": "このワインの特徴を1〜2文で説明",
  "pairingTags": ["${pairingTagsStr}" から相性の良い料理タグを3〜5個選択],
  "cuisineStyle": "このワインに合う料理ジャンル（例：イタリアン、フレンチ、和食など）"
}

【ペアリング選定の原則 - 必ず守ること】
1. 地域マッチング: ワインの産地と同じ地域の料理は相性が良い（イタリアワインならイタリアン、ブルゴーニュなら郷土料理）
2. 重さのバランス: フルボディの赤ワインには重厚な肉料理、軽い白ワインには繊細な料理
3. 伝統的な組み合わせを優先: 長年愛されてきたクラシックなペアリングを重視

【除外ルール - 以下の組み合わせは避けること】
- タンニンの強い赤ワイン（ネッビオーロ、カベルネ等）に: 辛いスパイス料理（カレー、麻婆豆腐等）、酢を多用する料理、中華料理全般
- 繊細な白ワインに: 強い香辛料を使った料理、ニンニクが主体の料理
- エレガントな赤ワイン（ピノ・ノワール、ネッビオーロ等）に: ジャンクフード、揚げ物主体の料理、餃子・点心類

【タグ選定の注意】
- "spicy"タグは、ワインに合うスパイス（黒胡椒、ハーブ）を使った料理向け。カレーや激辛料理には使わない
- pairingTagsは厳選して3〜5個。本当に相性が良いもののみを選ぶ
- 単に「味が強い」だけで選ばない。ワインとの調和を考慮する

【ルール】
- wineTypeは必ず "red", "white", "sparkling", "rose" のいずれか
- characteristicsは上記リストからのみ選択
- pairingTagsは上記リストからのみ選択
- JSONのみを出力。コードブロックや説明は不要

【出力例】
{"wineType":"red","characteristics":["tannic","bold","woody","smooth"],"description":"バローロはネッビオーロ種から造られる力強いタンニンと複雑なアロマを持つイタリアの偉大な赤ワインです。","pairingTags":["red_meat","stewed","mushroom","roasted"],"cuisineStyle":"イタリアン、特にピエモンテ料理"}`;
}

export interface WineAnalysisResult {
  wineType: "red" | "white" | "sparkling" | "rose";
  characteristics: string[];
  description: string;
  pairingTags: string[];
  cuisineStyle: string;
}

export function parseWineAnalysis(response: string): WineAnalysisResult | null {
  try {
    // JSONを抽出（コードブロックで囲まれている場合も対応）
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return null;
    }

    const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    // wineTypeのバリデーション
    const validWineTypes = ["red", "white", "sparkling", "rose"] as const;
    const wineType = validWineTypes.includes(parsed.wineType as typeof validWineTypes[number])
      ? (parsed.wineType as typeof validWineTypes[number])
      : "white";

    // characteristicsのバリデーション
    const characteristics = Array.isArray(parsed.characteristics)
      ? (parsed.characteristics as string[]).filter((c) =>
          (WINE_CHARACTERISTICS as readonly string[]).includes(c)
        )
      : [];

    // pairingTagsのバリデーション
    const pairingTags = Array.isArray(parsed.pairingTags)
      ? (parsed.pairingTags as string[]).filter((t) =>
          (DISH_TAGS as readonly string[]).includes(t)
        )
      : [];

    // descriptionの取得
    const description =
      typeof parsed.description === "string" ? parsed.description : "";

    // cuisineStyleの取得
    const cuisineStyle =
      typeof parsed.cuisineStyle === "string" ? parsed.cuisineStyle : "";

    return {
      wineType,
      characteristics,
      description,
      pairingTags,
      cuisineStyle,
    };
  } catch {
    return null;
  }
}
