import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

export interface InstalledFont {
  id: string;
  fontFamily: string;
  weights: number[];
  category: string;
  files: string[];
  fontDir: string;
  cssPath?: string;
  framework?: string;
  installedAt: string;
}

interface FontManifest {
  version: 1;
  fonts: InstalledFont[];
}

const MANIFEST_FILENAME = "fonts.manifest.json";

function getManifestPath(projectRoot: string): string {
  return join(projectRoot, MANIFEST_FILENAME);
}

export function readManifest(projectRoot: string): FontManifest {
  const path = getManifestPath(projectRoot);
  if (!existsSync(path)) {
    return { version: 1, fonts: [] };
  }
  const raw = readFileSync(path, "utf-8");
  return JSON.parse(raw) as FontManifest;
}

export function writeManifest(projectRoot: string, manifest: FontManifest): void {
  const path = getManifestPath(projectRoot);
  writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
}

export function addFontToManifest(projectRoot: string, font: InstalledFont): void {
  const manifest = readManifest(projectRoot);
  const existingIdx = manifest.fonts.findIndex(f => f.id === font.id);
  if (existingIdx >= 0) {
    manifest.fonts[existingIdx] = font;
  } else {
    manifest.fonts.push(font);
  }
  writeManifest(projectRoot, manifest);
}

export function updateManifestCssPath(projectRoot: string, fontId: string, cssPath: string): void {
  const manifest = readManifest(projectRoot);
  const font = manifest.fonts.find(f => f.id === fontId);
  if (font) {
    font.cssPath = cssPath;
    writeManifest(projectRoot, manifest);
  }
}

const MARKER_START = (id: string) => `<!-- fonts-mcp:${id} -->`;
const MARKER_END = (id: string) => `<!-- /fonts-mcp:${id} -->`;

export function appendToClaudeMd(projectRoot: string, font: InstalledFont): void {
  const claudeMdPath = join(projectRoot, "CLAUDE.md");
  let content = "";

  if (existsSync(claudeMdPath)) {
    content = readFileSync(claudeMdPath, "utf-8");
  }

  const startMarker = MARKER_START(font.id);
  const endMarker = MARKER_END(font.id);

  const weightsStr = font.weights.join(", ");
  const fontSection = [
    startMarker,
    `### Installed Font: ${font.fontFamily}`,
    `- CSS: \`font-family: '${font.fontFamily}', ${font.category};\``,
    `- Weights: ${weightsStr}`,
    `- Files: \`${font.fontDir}\``,
    font.cssPath ? `- CSS file: \`${font.cssPath}\`` : null,
    endMarker,
  ].filter(Boolean).join("\n");

  // Check if section already exists — replace it
  const startIdx = content.indexOf(startMarker);
  const endIdx = content.indexOf(endMarker);

  if (startIdx !== -1 && endIdx !== -1) {
    content = content.slice(0, startIdx) + fontSection + content.slice(endIdx + endMarker.length);
  } else {
    // Append new section
    if (!content.includes("## Installed Fonts")) {
      content += "\n\n## Installed Fonts\n\n";
    }
    content += fontSection + "\n\n";
  }

  writeFileSync(claudeMdPath, content, "utf-8");
}
