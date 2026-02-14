export type FontCategory = "sans-serif" | "serif" | "display" | "handwriting" | "monospace";
export type Language = "ko" | "en";
export type UseCase = "heading" | "body" | "ui" | "code" | "logo";
export type ProjectType = "landing-page" | "dashboard" | "blog" | "e-commerce" | "portfolio";
export type DownloadSource = "github" | "google-fonts" | "cdn";
export type FontDisplay = "swap" | "block" | "fallback" | "optional" | "auto";

export interface FontEntry {
  id: string;
  name: { ko: string; en: string };
  fontFamily: string;
  category: FontCategory;
  weights: number[];
  languages: Language[];
  license: { type: string; commercial: boolean };
  download: {
    url: string;
    source: DownloadSource;
    format: string[];
  };
  useCases: UseCase[];
  projectTypes: ProjectType[];
  description: { ko: string; en: string };
  tags: string[];
  pairsWith: string[];
}

export interface FontSummary {
  id: string;
  name: { ko: string; en: string };
  fontFamily: string;
  category: FontCategory;
  weights: number[];
  languages: Language[];
  useCases: UseCase[];
  tags: string[];
}

export interface FontRecommendation {
  font: FontSummary;
  score: number;
  reasons: string[];
  pairing?: FontSummary;
}
