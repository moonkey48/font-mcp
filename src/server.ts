import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { listFontsSchema, listFonts } from "./tools/list-fonts.js";
import { recommendFontsSchema, recommendFonts } from "./tools/recommend-fonts.js";
import { getFontDetailsSchema, getFontDetails } from "./tools/get-font-details.js";
import { downloadFontSchema, downloadFont } from "./tools/download-font.js";
import { generateFontCssSchema, generateFontCss } from "./tools/generate-font-css.js";

const server = new McpServer({
  name: "fonts-mcp",
  version: "0.1.0",
});

// Tool 1: List fonts with filtering
server.tool(
  "list_fonts",
  "폰트 목록을 조회합니다. 카테고리, 언어, 용도별로 필터링할 수 있습니다. Browse and filter the font catalog by category, language, use case, or search keyword.",
  listFontsSchema,
  async (params) => listFonts(params),
);

// Tool 2: Recommend fonts for a project
server.tool(
  "recommend_fonts",
  "프로젝트 유형과 용도에 맞는 폰트를 추천합니다. 페어링도 제안할 수 있습니다. Get font recommendations based on project type, use case, and style preferences. Can suggest font pairings.",
  recommendFontsSchema,
  async (params) => recommendFonts(params),
);

// Tool 3: Get font details
server.tool(
  "get_font_details",
  "특정 폰트의 상세 정보를 조회합니다 (라이선스, 다운로드 URL, 페어링 등). Get detailed information about a specific font including license, download URL, and pairings.",
  getFontDetailsSchema,
  async (params) => getFontDetails(params as any),
);

// Tool 4: Download font
server.tool(
  "download_font",
  "폰트를 다운로드하여 프로젝트에 저장합니다. GitHub/Google Fonts에서 자동으로 다운로드하고 압축을 해제합니다. Download a font to your project. Automatically fetches from GitHub/Google Fonts and extracts.",
  downloadFontSchema,
  async (params) => downloadFont(params as any),
);

// Tool 5: Generate CSS
server.tool(
  "generate_font_css",
  "폰트 파일을 기반으로 @font-face CSS를 생성합니다. 파일로 저장하거나 텍스트로 반환합니다. Generate @font-face CSS declarations from downloaded font files.",
  generateFontCssSchema,
  async (params) => generateFontCss(params as any),
);

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("[fonts-mcp] Server started\n");
}

main().catch((error) => {
  process.stderr.write(`[fonts-mcp] Fatal error: ${error}\n`);
  process.exit(1);
});
