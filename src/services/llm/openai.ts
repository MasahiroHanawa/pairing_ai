import { buildDishTaggingPrompt, parseDishTags } from "@/prompts/dish_tagging";
import { buildPairingReasonPrompt } from "@/prompts/pairing_reason";
import {
  buildWineAnalysisPrompt,
  parseWineAnalysis,
  type WineAnalysisResult,
} from "@/prompts/wine_analysis";

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions";

interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}

async function callOpenAI(prompt: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.warn("OPENAI_API_KEY is not set. Skipping LLM enrichment.");
    return "";
  }

  try {
    const response = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 150,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      return "";
    }

    const data = (await response.json()) as OpenAIResponse;
    return data.choices[0]?.message?.content?.trim() ?? "";
  } catch (error) {
    console.error("OpenAI API call failed:", error);
    return "";
  }
}

/** 料理名からタグを生成 */
export async function generateDishTags(dishName: string): Promise<string[]> {
  const prompt = buildDishTaggingPrompt(dishName);
  const response = await callOpenAI(prompt);

  if (!response) {
    return [];
  }

  return parseDishTags(response);
}

/** ペアリング理由を生成 */
export async function generatePairingReason(
  dishName: string,
  wineType: string,
  dishTags: string[]
): Promise<string> {
  const prompt = buildPairingReasonPrompt(dishName, wineType, dishTags);
  const response = await callOpenAI(prompt);

  return response || "";
}

/** ワイン名から特徴を分析 */
export async function analyzeWine(
  wineName: string
): Promise<WineAnalysisResult | null> {
  const prompt = buildWineAnalysisPrompt(wineName);
  const response = await callOpenAI(prompt);

  if (!response) {
    return null;
  }

  return parseWineAnalysis(response);
}
