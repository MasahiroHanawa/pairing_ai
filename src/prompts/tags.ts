/** 固定語彙タグ一覧 */
export const DISH_TAGS = [
  // 味
  "sweet",
  "salty",
  "sour",
  "bitter",
  "umami",
  // 強さ
  "light",
  "medium",
  "bold",
  // 脂
  "fatty",
  "creamy",
  // 辛
  "spicy",
  // 香り
  "citrus",
  "floral",
  "herbal",
  "smoky",
  "woody",
  "roasted",
  // 口当たり
  "crisp",
  // 調理法
  "fried",
  "grilled",
  "stewed",
  "raw",
  // 食材
  "tomato",
  "dairy",
  "seafood",
  "red_meat",
  "chicken",
  "mushroom",
  "garlic",
  "onion",
] as const;

export type DishTag = (typeof DISH_TAGS)[number];

export const WINE_TAGS: Record<string, string[]> = {
  red: ["tannic", "bold", "woody", "red_meat"],
  white: ["crisp", "citrus", "light", "seafood"],
  sparkling: ["fizzy", "crisp", "light", "citrus"],
  rose: ["floral", "light", "crisp"],
};
