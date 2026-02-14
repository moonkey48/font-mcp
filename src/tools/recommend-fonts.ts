import { z } from "zod/v3";
import { recommendFonts as recommend } from "../catalog/loader.js";

export const recommendFontsSchema = {
  projectType: z.enum(["landing-page", "dashboard", "blog", "e-commerce", "portfolio"]).optional().describe("Type of project to recommend fonts for"),
  useCase: z.enum(["heading", "body", "ui", "code", "logo"]).optional().describe("Intended use case for the font"),
  style: z.string().optional().describe("Desired style keywords (e.g. 'modern', 'elegant', 'geometric')"),
  needsPairing: z.boolean().optional().describe("Whether to suggest font pairings"),
};

export async function recommendFonts(params: {
  projectType?: string;
  useCase?: string;
  style?: string;
  needsPairing?: boolean;
}) {
  const results = recommend({
    projectType: params.projectType as any,
    useCase: params.useCase as any,
    style: params.style,
    needsPairing: params.needsPairing,
  });

  if (results.length === 0) {
    return {
      content: [{ type: "text" as const, text: "조건에 맞는 추천 폰트가 없습니다. 다른 조건으로 시도해보세요." }],
    };
  }

  const text = results.map((r, i) => {
    let entry = `${i + 1}. **${r.font.name.en}** (${r.font.name.ko}) — score: ${r.score}\n   CSS: \`font-family: '${r.font.fontFamily}', ${r.font.category};\`\n   Category: ${r.font.category} | Weights: ${r.font.weights.join(", ")}\n   추천 사유: ${r.reasons.join("; ")}`;
    if (r.pairing) {
      entry += `\n   📎 페어링 추천: **${r.pairing.name.en}** (${r.pairing.name.ko}) — CSS: \`'${r.pairing.fontFamily}'\``;
    }
    return entry;
  }).join("\n\n");

  return {
    content: [{ type: "text" as const, text: `폰트 추천 결과 (${results.length}개):\n\n${text}` }],
  };
}
