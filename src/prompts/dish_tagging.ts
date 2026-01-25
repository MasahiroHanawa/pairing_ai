import { DISH_TAGS } from "./tags";

const tagsListStr = DISH_TAGS.join(", ");

export function buildDishTaggingPrompt(dishName: string): string {
  return `あなたは料理の特徴を分析するアシスタントです。

以下の料理名から、その料理の特徴を表すタグを選んでください。

【料理名】
${dishName}

【選択可能なタグ】
${tagsListStr}

【ルール】
- 上記のタグリストから3〜6個を選んでください
- タグはカンマ区切りで出力してください
- タグリストにないものは絶対に使わないでください
- 説明は不要です。タグのみを出力してください

【出力例】
umami, salty, tomato, grilled`;
}

export function parseDishTags(response: string): string[] {
  const tags = response
    .toLowerCase()
    .split(",")
    .map((t) => t.trim())
    .filter((t) => (DISH_TAGS as readonly string[]).includes(t));
  return tags;
}
