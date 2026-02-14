import { describe, expect, it } from "bun:test";
import { loadCatalog, searchFonts, recommendFonts, getFontById } from "../src/catalog/loader";

describe("loadCatalog", () => {
  it("should load all fonts", () => {
    const catalog = loadCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(20);
  });

  it("each font should have required fields", () => {
    const catalog = loadCatalog();
    for (const font of catalog) {
      expect(font.id).toBeTruthy();
      expect(font.name.ko).toBeTruthy();
      expect(font.name.en).toBeTruthy();
      expect(font.fontFamily).toBeTruthy();
      expect(font.category).toBeTruthy();
      expect(font.weights.length).toBeGreaterThan(0);
      expect(font.languages.length).toBeGreaterThan(0);
      expect(font.download.url).toBeTruthy();
      expect(font.download.source).toBeTruthy();
    }
  });

  it("fontFamily should differ from name.en for gmarket-sans", () => {
    const font = getFontById("gmarket-sans");
    expect(font).toBeDefined();
    expect(font!.name.en).toBe("Gmarket Sans");
    expect(font!.fontFamily).toBe("GmarketSans");
  });

  it("searchFonts should include fontFamily in results", () => {
    const results = searchFonts({ search: "pretendard" });
    expect(results[0].fontFamily).toBe("Pretendard");
  });
});

describe("getFontById", () => {
  it("should find Pretendard", () => {
    const font = getFontById("pretendard");
    expect(font).toBeDefined();
    expect(font!.name.en).toBe("Pretendard");
  });

  it("should return undefined for unknown font", () => {
    const font = getFontById("nonexistent-font");
    expect(font).toBeUndefined();
  });
});

describe("searchFonts", () => {
  it("should filter by category", () => {
    const results = searchFonts({ category: "monospace" });
    expect(results.length).toBeGreaterThan(0);
    for (const f of results) {
      expect(f.category).toBe("monospace");
    }
  });

  it("should filter by language", () => {
    const results = searchFonts({ language: "ko" });
    expect(results.length).toBeGreaterThan(0);
    for (const f of results) {
      expect(f.languages).toContain("ko");
    }
  });

  it("should filter by useCase", () => {
    const results = searchFonts({ useCase: "code" });
    expect(results.length).toBeGreaterThan(0);
    for (const f of results) {
      expect(f.useCases).toContain("code");
    }
  });

  it("should search by name", () => {
    const results = searchFonts({ search: "pretendard" });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.some(f => f.id === "pretendard")).toBe(true);
  });

  it("should search by Korean name", () => {
    const results = searchFonts({ search: "프리텐다드" });
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.some(f => f.id === "pretendard")).toBe(true);
  });

  it("should combine filters", () => {
    const results = searchFonts({ category: "sans-serif", language: "ko" });
    expect(results.length).toBeGreaterThan(0);
    for (const f of results) {
      expect(f.category).toBe("sans-serif");
      expect(f.languages).toContain("ko");
    }
  });

  it("should return empty for no match", () => {
    const results = searchFonts({ search: "zzzznotexist" });
    expect(results.length).toBe(0);
  });
});

describe("recommendFonts", () => {
  it("should recommend fonts for blog project", () => {
    const results = recommendFonts({ projectType: "blog" });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].score).toBeGreaterThan(0);
    expect(results[0].reasons.length).toBeGreaterThan(0);
  });

  it("should recommend fonts for heading use case", () => {
    const results = recommendFonts({ useCase: "heading" });
    expect(results.length).toBeGreaterThan(0);
  });

  it("should include pairings when requested", () => {
    const results = recommendFonts({ projectType: "blog", needsPairing: true });
    const withPairing = results.filter(r => r.pairing);
    expect(withPairing.length).toBeGreaterThan(0);
  });

  it("should match style keywords", () => {
    const results = recommendFonts({ style: "modern" });
    expect(results.length).toBeGreaterThan(0);
  });

  it("should sort by score descending", () => {
    const results = recommendFonts({ projectType: "dashboard", useCase: "ui" });
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].score).toBeGreaterThanOrEqual(results[i].score);
    }
  });
});
