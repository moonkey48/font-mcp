import { z } from "zod/v3";
import { getFontById } from "../catalog/loader.js";

export const getFontDetailsSchema = {
  fontId: z.string().describe("Font ID to get details for (e.g. 'pretendard', 'inter')"),
};

export async function getFontDetails(params: { fontId: string }) {
  const font = getFontById(params.fontId);

  if (!font) {
    return {
      content: [{ type: "text" as const, text: `폰트 '${params.fontId}'를 찾을 수 없습니다. list_fonts로 사용 가능한 폰트를 확인하세요.` }],
    };
  }

  const text = [
    `# ${font.name.en} (${font.name.ko})`,
    ``,
    `**CSS font-family:** \`'${font.fontFamily}', ${font.category}\``,
    `**Category:** ${font.category}`,
    `**Weights:** ${font.weights.join(", ")}`,
    `**Languages:** ${font.languages.join(", ")}`,
    `**License:** ${font.license.type} (상업적 사용: ${font.license.commercial ? "가능" : "불가"})`,
    ``,
    `## Description`,
    `${font.description.ko}`,
    `${font.description.en}`,
    ``,
    `## Use Cases`,
    `${font.useCases.join(", ")}`,
    ``,
    `## Project Types`,
    `${font.projectTypes.join(", ")}`,
    ``,
    `## Tags`,
    `${font.tags.join(", ")}`,
    ``,
    `## Download`,
    `Source: ${font.download.source}`,
    `Format: ${font.download.format.join(", ")}`,
    `URL: ${font.download.url}`,
    ``,
    `## Pairs With`,
    `${font.pairsWith.join(", ") || "없음"}`,
  ].join("\n");

  return {
    content: [{ type: "text" as const, text }],
  };
}
