import { z } from "zod/v3";
import { searchFonts } from "../catalog/loader.js";

export const listFontsSchema = {
  category: z.enum(["sans-serif", "serif", "display", "handwriting", "monospace"]).optional().describe("Filter by font category"),
  language: z.enum(["ko", "en"]).optional().describe("Filter by supported language"),
  useCase: z.enum(["heading", "body", "ui", "code", "logo"]).optional().describe("Filter by intended use case"),
  search: z.string().optional().describe("Search by font name, tag, or description"),
};

export async function listFonts(params: {
  category?: string;
  language?: string;
  useCase?: string;
  search?: string;
}) {
  const results = searchFonts({
    category: params.category as any,
    language: params.language as any,
    useCase: params.useCase as any,
    search: params.search,
  });

  if (results.length === 0) {
    return {
      content: [{ type: "text" as const, text: "조건에 맞는 폰트를 찾을 수 없습니다. 다른 조건으로 검색해보세요." }],
    };
  }

  const text = results.map(f =>
    `**${f.name.en}** (${f.name.ko}) — ${f.category}\n  CSS: \`font-family: '${f.fontFamily}', ${f.category};\`\n  Weights: ${f.weights.join(", ")} | Languages: ${f.languages.join(", ")}\n  Use: ${f.useCases.join(", ")} | Tags: ${f.tags.join(", ")}`
  ).join("\n\n");

  return {
    content: [{ type: "text" as const, text: `${results.length}개의 폰트를 찾았습니다:\n\n${text}` }],
  };
}
