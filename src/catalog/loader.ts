import type { FontEntry, FontSummary, FontRecommendation, FontCategory, Language, UseCase, ProjectType } from "../types.js";
import catalogData from "./fonts.json";

const catalog: FontEntry[] = catalogData as FontEntry[];

export function loadCatalog(): FontEntry[] {
  return catalog;
}

export function getFontById(id: string): FontEntry | undefined {
  return catalog.find(f => f.id === id);
}

function toSummary(font: FontEntry): FontSummary {
  return {
    id: font.id,
    name: font.name,
    fontFamily: font.fontFamily,
    category: font.category,
    weights: font.weights,
    languages: font.languages,
    useCases: font.useCases,
    tags: font.tags,
  };
}

export function searchFonts(options: {
  category?: FontCategory;
  language?: Language;
  useCase?: UseCase;
  search?: string;
}): FontSummary[] {
  let results = [...catalog];

  if (options.category) {
    results = results.filter(f => f.category === options.category);
  }

  if (options.language) {
    results = results.filter(f => f.languages.includes(options.language!));
  }

  if (options.useCase) {
    results = results.filter(f => f.useCases.includes(options.useCase!));
  }

  if (options.search) {
    const q = options.search.toLowerCase();
    results = results.filter(f =>
      f.name.ko.toLowerCase().includes(q) ||
      f.name.en.toLowerCase().includes(q) ||
      f.tags.some(t => t.toLowerCase().includes(q)) ||
      f.description.ko.includes(q) ||
      f.description.en.toLowerCase().includes(q)
    );
  }

  return results.map(toSummary);
}

export function recommendFonts(options: {
  projectType?: ProjectType;
  useCase?: UseCase;
  style?: string;
  needsPairing?: boolean;
}): FontRecommendation[] {
  const scored: { font: FontEntry; score: number; reasons: string[] }[] = [];

  for (const font of catalog) {
    let score = 0;
    const reasons: string[] = [];

    // Project type matching
    if (options.projectType && font.projectTypes.includes(options.projectType)) {
      score += 3;
      reasons.push(`${options.projectType} 프로젝트에 적합`);
    }

    // Use case matching
    if (options.useCase && font.useCases.includes(options.useCase)) {
      score += 3;
      reasons.push(`${options.useCase} 용도에 적합`);
    }

    // Style/tag matching
    if (options.style) {
      const styleLower = options.style.toLowerCase();
      const matchingTags = font.tags.filter(t => t.toLowerCase().includes(styleLower));
      if (matchingTags.length > 0) {
        score += 2;
        reasons.push(`스타일 매칭: ${matchingTags.join(", ")}`);
      }
      // Also check description
      if (font.description.ko.includes(styleLower) || font.description.en.toLowerCase().includes(styleLower)) {
        score += 1;
        reasons.push("설명에서 스타일 매칭");
      }
    }

    // Popularity bonus
    if (font.tags.includes("popular")) {
      score += 1;
      reasons.push("인기 폰트");
    }

    // Web optimized bonus
    if (font.tags.includes("web-optimized")) {
      score += 1;
      reasons.push("웹 최적화");
    }

    if (score > 0) {
      scored.push({ font, score, reasons });
    }
  }

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Take top results
  const top = scored.slice(0, 5);

  return top.map(({ font, score, reasons }) => {
    const rec: FontRecommendation = {
      font: toSummary(font),
      score,
      reasons,
    };

    // Add pairing if requested
    if (options.needsPairing && font.pairsWith.length > 0) {
      const pairId = font.pairsWith[0];
      const pairFont = catalog.find(f => f.id === pairId);
      if (pairFont) {
        rec.pairing = toSummary(pairFont);
      }
    }

    return rec;
  });
}
