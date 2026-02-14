import { z } from "zod/v3";
import { getFontById } from "../catalog/loader.js";
import { existsSync, mkdirSync, writeFileSync, readdirSync, renameSync, rmSync } from "fs";
import { join, extname, basename, resolve } from "path";
import { tmpdir } from "os";
import { execSync } from "child_process";
import { addFontToManifest, appendToClaudeMd } from "./manifest.js";

export const downloadFontSchema = {
  fontId: z.string().describe("Font ID to download (e.g. 'pretendard', 'inter')"),
  outputDir: z.string().optional().describe("Output directory for font files (default: auto-detected based on framework)"),
  formats: z.array(z.string()).optional().describe("Desired font formats to keep (e.g. ['woff2', 'woff', 'ttf'])"),
  framework: z.enum(["nextjs", "vite", "auto"]).optional().describe("Project framework (default: 'auto' — auto-detects from config files)"),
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

function getDefaultOutputDir(framework: Framework): string {
  if (framework === "nextjs" || framework === "vite") {
    return "./public/fonts";
  }
  return "./fonts";
}

function getFrameworkHint(framework: Framework, font: { fontFamily: string; category: string; id: string }, fontOutputDir: string): string[] {
  if (framework === "nextjs") {
    return [
      ``,
      `🔧 **Next.js 사용법** (\`next/font/local\`):`,
      `\`\`\`typescript`,
      `import localFont from 'next/font/local';`,
      ``,
      `const ${font.id.replace(/-/g, "_")} = localFont({`,
      `  src: '../public/fonts/${font.id}/<파일명>.woff2',`,
      `  variable: '--font-${font.id}',`,
      `});`,
      `\`\`\``,
    ];
  }
  if (framework === "vite") {
    return [
      ``,
      `🔧 **Vite 사용법** (\`@font-face\`):`,
      `\`\`\`css`,
      `@font-face {`,
      `  font-family: '${font.fontFamily}';`,
      `  src: url('/fonts/${font.id}/<파일명>.woff2') format('woff2');`,
      `  font-weight: 400;`,
      `  font-display: swap;`,
      `}`,
      `\`\`\``,
    ];
  }
  return [];
}

const FONT_EXTENSIONS = new Set([".woff2", ".woff", ".ttf", ".otf", ".eot"]);

function findFontFiles(dir: string, formats?: string[]): string[] {
  const results: string[] = [];
  if (!existsSync(dir)) return results;

  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findFontFiles(fullPath, formats));
    } else if (entry.isFile()) {
      const ext = extname(entry.name).toLowerCase();
      if (FONT_EXTENSIONS.has(ext)) {
        if (!formats || formats.some(f => `.${f}` === ext)) {
          results.push(fullPath);
        }
      }
    }
  }
  return results;
}

async function downloadFromGoogleFonts(
  font: { id: string; name: { en: string }; weights: number[] },
  fontOutputDir: string,
): Promise<string[]> {
  const weightsParam = font.weights.join(";");
  const familyName = font.name.en.replace(/ /g, "+");
  const cssUrl = `https://fonts.googleapis.com/css2?family=${familyName}:wght@${weightsParam}`;

  // Fetch CSS with browser UA to get ttf URLs
  const cssResponse = await fetch(cssUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  });

  if (!cssResponse.ok) {
    throw new Error(`Google Fonts CSS fetch failed: ${cssResponse.status}`);
  }

  const css = await cssResponse.text();

  // Parse font URLs and weights from CSS
  const blocks = css.split("@font-face");
  const downloaded: string[] = [];

  for (const block of blocks) {
    const urlMatch = block.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/);
    const weightMatch = block.match(/font-weight:\s*(\d+)/);
    if (!urlMatch) continue;

    const fontUrl = urlMatch[1];
    const weight = weightMatch ? weightMatch[1] : "400";
    const ext = extname(fontUrl).split("?")[0] || ".ttf";
    const filename = `${font.name.en.replace(/ /g, "")}-${weight}${ext}`;

    const response = await fetch(fontUrl);
    if (!response.ok) continue;

    const buffer = await response.arrayBuffer();
    const destPath = join(fontOutputDir, filename);
    writeFileSync(destPath, Buffer.from(buffer));
    downloaded.push(filename);
  }

  return downloaded;
}

async function downloadFromZip(
  font: { id: string; download: { url: string; format: string[] } },
  fontOutputDir: string,
  formats?: string[],
): Promise<void> {
  const tmpDir = join(tmpdir(), `fonts-mcp-${font.id}-${Date.now()}`);
  mkdirSync(tmpDir, { recursive: true });

  const tmpFile = join(tmpDir, `${font.id}.zip`);

  const response = await fetch(font.download.url);
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  }

  const buffer = await response.arrayBuffer();
  writeFileSync(tmpFile, Buffer.from(buffer));

  // Unzip
  const extractDir = join(tmpDir, "extracted");
  mkdirSync(extractDir, { recursive: true });
  execSync(`unzip -o -q "${tmpFile}" -d "${extractDir}"`);

  // Find font files
  const desiredFormats = formats || font.download.format;
  let fontFiles = findFontFiles(extractDir, desiredFormats);

  if (fontFiles.length === 0) {
    fontFiles = findFontFiles(extractDir);
  }

  if (fontFiles.length === 0) {
    rmSync(tmpDir, { recursive: true, force: true });
    throw new Error("No font files found in the downloaded archive.");
  }

  for (const file of fontFiles) {
    const destPath = join(fontOutputDir, basename(file));
    renameSync(file, destPath);
  }

  rmSync(tmpDir, { recursive: true, force: true });
}

export async function downloadFont(params: {
  fontId: string;
  outputDir?: string;
  formats?: string[];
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
  const outputDir = params.outputDir || getDefaultOutputDir(framework);
  const fontOutputDir = join(outputDir, font.id);

  mkdirSync(fontOutputDir, { recursive: true });

  try {
    if (font.download.source === "google-fonts") {
      await downloadFromGoogleFonts(font, fontOutputDir);
    } else {
      await downloadFromZip(font, fontOutputDir, params.formats);
    }

    const downloadedFiles = readdirSync(fontOutputDir);
    const projectRoot = resolve(".");

    // Update manifest
    const installedFont = {
      id: font.id,
      fontFamily: font.fontFamily,
      weights: font.weights,
      category: font.category,
      files: downloadedFiles,
      fontDir: fontOutputDir,
      framework: framework !== "unknown" ? framework : undefined,
      installedAt: new Date().toISOString(),
    };
    addFontToManifest(projectRoot, installedFont);
    appendToClaudeMd(projectRoot, installedFont);

    const frameworkLabel = framework !== "unknown" ? ` (${framework} 감지됨)` : "";
    const hints = getFrameworkHint(framework, font, fontOutputDir);

    return {
      content: [{
        type: "text" as const,
        text: [
          `✅ **${font.name.en}** 폰트를 다운로드했습니다.${frameworkLabel}`,
          ``,
          `📁 경로: ${fontOutputDir}`,
          `📦 파일 (${downloadedFiles.length}개):`,
          ...downloadedFiles.map(f => `  - ${f}`),
          ``,
          `🔧 CSS font-family: \`'${font.fontFamily}', ${font.category}\``,
          `📋 fonts.manifest.json 업데이트 완료`,
          `📝 CLAUDE.md에 폰트 정보 추가 완료`,
          ...hints,
          ``,
          `다음 단계: \`generate_font_css\` 도구로 CSS를 생성할 수 있습니다.`,
        ].join("\n"),
      }],
    };
  } catch (error) {
    return {
      content: [{
        type: "text" as const,
        text: `❌ 폰트 다운로드 실패: ${error instanceof Error ? error.message : String(error)}`,
      }],
    };
  }
}
