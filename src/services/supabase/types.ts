// DBスキーマから生成される型定義
// 本番では `supabase gen types typescript` で生成する

export type ItemType = "dish" | "drink";
export type DrinkCategory = "red" | "white" | "sparkling" | "rose";

export interface ItemRow {
  id: string;
  type: ItemType;
  name: string;
  normalized_name: string;
  drink_category: DrinkCategory | null;
  tags: string[];
  meta: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
}

export interface RecipeRow {
  id: string;
  dish_item_id: string;
  source_url: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PairingRow {
  id: string;
  dish_item_id: string;
  drink_item_id: string;
  ai_reason_short: string | null;
  ai_reason: Record<string, unknown>;
  ai_reason_tags: string[];
  seed_source: string | null;
  created_at: string;
}

export interface ReviewRow {
  id: string;
  user_id: string;
  pairing_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface WineAnalysisRow {
  id: string;
  normalized_name: string;
  display_name: string;
  wine_type: DrinkCategory;
  characteristics: string[];
  description: string | null;
  pairing_tags: string[];
  ai_response: Record<string, unknown>;
  created_at: string;
}

export interface Database {
  public: {
    Tables: {
      items: {
        Row: ItemRow;
        Insert: Omit<ItemRow, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<ItemRow>;
      };
      recipes: {
        Row: RecipeRow;
        Insert: Omit<RecipeRow, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<RecipeRow>;
      };
      pairings: {
        Row: PairingRow;
        Insert: Omit<PairingRow, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<PairingRow>;
      };
      reviews: {
        Row: ReviewRow;
        Insert: Omit<ReviewRow, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<ReviewRow>;
      };
      wine_analysis_cache: {
        Row: WineAnalysisRow;
        Insert: Omit<WineAnalysisRow, "id" | "created_at"> & { id?: string; created_at?: string };
        Update: Partial<WineAnalysisRow>;
      };
    };
    Enums: {
      item_type: ItemType;
      drink_category: DrinkCategory;
    };
  };
}
