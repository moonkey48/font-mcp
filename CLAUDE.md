# Fonts MCP Server

한국어/영문 폰트 카탈로그 MCP 서버. 프론트엔드 개발 시 폰트 추천, 다운로드, CSS 생성을 자동화합니다.

## 사용 가능한 도구

- `list_fonts` — 카테고리, 언어, 용도별 폰트 목록 조회
- `recommend_fonts` — 프로젝트 유형에 맞는 폰트 추천 (페어링 포함)
- `get_font_details` — 특정 폰트의 상세 정보 (라이선스, 다운로드 URL 등)
- `download_font` — 폰트 다운로드 (GitHub/Google Fonts → 프로젝트 로컬)
- `generate_font_css` — @font-face CSS 생성

## 일반적인 사용 흐름

1. 유저가 프로젝트 컨텍스트를 언급하면 → `recommend_fonts`로 추천
2. 유저가 폰트를 선택하면 → `download_font`로 다운로드
3. 다운로드 후 → `generate_font_css`로 CSS 생성

## 빌드 & 실행

```bash
bun install
bun run build
bun run start
```

## 테스트

```bash
bun test
```
