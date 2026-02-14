import { z } from "zod/v3";
import { getFontById } from "../catalog/loader.js";
import { existsSync, readdirSync, writeFileSync } from "fs";
import { join, extname, relative, dirname, resolve } from "path";
import { updateManifestCssPath } from "./manifest.js";

export const generateFontCssSchema = {
  fontId: z.string().describe("Font ID to generate CSS for"),
  fontDir: z.string().optional().describe("Directory containing font files (default: auto-detected based on framework)"),
  cssOutputPath: z.string().optional().describe("Path to write CSS file (if omitted, returns CSS as text)"),
  fontDisplay: z.enum(["swap", "block", "fallback", "optional", "auto"]).optional().describe("font-display property value (default: 'swap')"),
  framework: z.enum(["nextjs", "vite", "auto"]).optional().describe("Project framework for URL path style (default: 'auto')"),
};

type Framework = "nextjs" | "vite" | "unknown";

function detectFramework(): Framework {
  if (
    existsSync("next.config.js") ||
    existsSync("next.config.mjs") ||
    existsSync("next.config.ts")
  ) {
    return "nextjs";
  }
  if (
    existsSync("vite.config.js") ||
    existsSync("vite.config.ts") ||
    existsSync("vite.config.mjs")
  ) {
    return "vite";
  }
  return "unknown";
}

function getDefaultFontDir(framework: Framework, fontId: string): string {
  if (framework === "nextjs" || framework === "vite") {
    return `./public/fonts/${fontId}`;
  }
  return `./fonts/${fontId}`;
}

const WEIGHT_NAMES: Record<number, string> = {
  100: "Thin",
  200: "ExtraLight",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "SemiBold",
  700: "Bold",
  800: "ExtraBold",
  900: "Black",
};

const FORMAT_MAP: Record<string, string> = {
  ".woff2": "woff2",
  ".woff": "woff",
  ".ttf": "truetype",
  ".otf": "opentype",
  ".eot": "embedded-opentype",
};

interface FontFileInfo {
  path: string;
  weight: number;
  format: string;
  ext: string;
}

function detectWeight(filename: string): number {
  const lower = filename.toLowerCase();

  // Check explicit weight numbers
  const weightMatch = lower.match(/[-_](\d{3})[-_.]/);
  if (weightMatch) {
    const w = parseInt(weightMatch[1]);
    if (w >= 100 && w <= 900) return w;
  }

  // Check weight name patterns
  const patterns: [RegExp, number][] = [
    [/thin|hairline/i, 100],
    [/extralight|ultralight/i, 200],
    [/light/i, 300],
    [/regular|normal/i, 400],
    [/medium/i, 500],
    [/semibold|demibold/i, 600],
    [/extrabold|ultrabold/i, 800],
    [/bold/i, 700],
    [/black|heavy/i, 900],
  ];

  for (const [pattern, weight] of patterns) {
    if (pattern.test(lower)) return weight;
  }

  return 400; // Default to regular
}

function parseFontFiles(dir: string): FontFileInfo[] {
  if (!existsSync(dir)) return [];

  const files = readdirSync(dir);
  const fontFiles: FontFileInfo[] = [];

  for (const file of files) {
    const ext = extname(file).toLowerCase();
    const format = FORMAT_MAP[ext];
    if (!format) continue;

    fontFiles.push({
      path: join(dir, file),
      weight: detectWeight(file),
      format,
      ext,
    });
  }

  return fontFiles;
}

export async function generateFontCss(params: {
  fontId: string;
  fontDir?: string;
  cssOutputPath?: string;
  fontDisplay?: string;
  framework?: string;
}) {
  const font = getFontById(params.fontId);
  if (!font) {
    return {
      content: [{ type: "text" as const, text: `폰트 '${params.fontId}'를 찾을 수 없습니다.` }],
    };
  }

  const framework: Framework = params.framework === "nextjs" || params.framework === "vite"
    ? params.framework
    : detectFramework();
  const fontDir = params.fontDir || getDefaultFontDir(framework, font.id);
  const fontDisplay = params.fontDisplay || "swap";
  const fontFamily = font.fontFamily;
  const useAbsolutePaths = framework === "nextjs" || framework === "vite";

  const fontFiles = parseFontFiles(fontDir);

  if (fontFiles.length === 0) {
    return {
      content: [{
        type: "text" as const,
        text: `⚠️ ${fontDir}에서 폰트 파일을 찾을 수 없습니다. 먼저 download_font으로 폰트를 다운로드하세요.`,
      }],
    };
  }

  // Group by weight, prefer woff2 > woff > ttf > otf
  const byWeight = new Map<number, FontFileInfo[]>();
  for (const file of fontFiles) {
    const existing = byWeight.get(file.weight) || [];
    existing.push(file);
    byWeight.set(file.weight, existing);
  }

  const cssBasePath = params.cssOutputPath ? dirname(params.cssOutputPath) : ".";

  const declarations: string[] = [];
  const sortedWeights = [...byWeight.keys()].sort((a, b) => a - b);

  for (const weight of sortedWeights) {
    const files = byWeight.get(weight)!;
    // Sort by format preference
    files.sort((a, b) => {
      const order = [".woff2", ".woff", ".ttf", ".otf", ".eot"];
      return order.indexOf(a.ext) - order.indexOf(b.ext);
    });

    const srcEntries = files.map(f => {
      let urlPath: string;
      if (useAbsolutePaths) {
        // For nextjs/vite: use absolute paths relative to public/
        const filename = f.path.split("/").pop()!;
        urlPath = `/fonts/${font.id}/${filename}`;
      } else {
        urlPath = relative(cssBasePath, f.path);
      }
      return `url('${urlPath}') format('${f.format}')`;
    });

    declarations.push(`@font-face {
  font-family: '${fontFamily}';
  font-style: normal;
  font-weight: ${weight};
  font-display: ${fontDisplay};
  src: ${srcEntries.join(",\n       ")};
}`);
  }

  const css = declarations.join("\n\n") + "\n";

  // Write to file or return as text
  if (params.cssOutputPath) {
    const outputDir = dirname(params.cssOutputPath);
    if (!existsSync(outputDir)) {
      const { mkdirSync } = await import("fs");
      mkdirSync(outputDir, { recursive: true });
    }
    writeFileSync(params.cssOutputPath, css, "utf-8");
    updateManifestCssPath(resolve("."), font.id, params.cssOutputPath);

    return {
      content: [{
        type: "text" as const,
        text: [
          `✅ **${font.name.en}** CSS를 생성했습니다.`,
          ``,
          `📁 경로: ${params.cssOutputPath}`,
          `📝 ${sortedWeights.length}개 weight 포함: ${sortedWeights.join(", ")}`,
          ``,
          `사용법:`,
          `\`\`\`css`,
          `@import url('${params.cssOutputPath}');`,
          ``,
          `body { font-family: '${fontFamily}', ${font.category}; }`,
          `\`\`\``,
        ].join("\n"),
      }],
    };
  }

  return {
    content: [{
      type: "text" as const,
      text: [
        `**${font.name.en}** @font-face CSS (${sortedWeights.length}개 weight):`,
        ``,
        `\`\`\`css`,
        css,
        `\`\`\``,
        ``,
        `사용법: \`font-family: '${fontFamily}', ${font.category};\``,
      ].join("\n"),
    }],
  };
}
