export function buildPairingReasonPrompt(
  dishName: string,
  wineType: string,
  dishTags: string[]
): string {
  const tagsStr = dishTags.length > 0 ? dishTags.join(", ") : "（タグなし）";

  return `あなたはワインと料理のペアリングについて説明するソムリエです。

以下の料理とワインタイプのペアリングについて、なぜ合うのか（または合う可能性があるか）を簡潔に説明してください。

【料理】${dishName}
【料理の特徴】${tagsStr}
【ワインタイプ】${wineType}

【ルール】
- 1〜2文で簡潔に説明してください
- 断定的すぎる表現は避け、「〜と相性が良いでしょう」「〜を引き立てます」のような柔らかい表現を使ってください
- 料理の特徴とワインの特徴がどう補完し合うかを説明してください
- 50文字以内で回答してください

【出力例】
トマトの酸味と赤ワインのタンニンがバランスよく調和し、料理の旨味を引き立てます。`;
}
