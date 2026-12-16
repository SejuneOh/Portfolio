/** @type {import('tailwindcss').Config} */
module.exports = {
  mode: 'jit',
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./app/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Notion-inspired palette (light + dark via CSS variables)
        page: "var(--bg)",
        surface: "var(--surface)",
        "surface-hover": "var(--surface-hover)",
        fg: "var(--ink)",
        muted: "var(--text-muted)",
        // 장식 경계 — 카드·구분선·격자
        line: "var(--border)",
        // 조작 요소의 경계 — 입력 필드·필터 칩·아웃라인 버튼·복사 버튼 (WCAG 1.4.11, #229)
        control: "var(--control-border)",
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
        },
        ink: "var(--ink)",
        lime: "var(--lime)",
      },
      fontFamily: {
        // 본문 기본. --font-display(IBM Plex Sans KR)가 한글을 포함하므로 그것을 먼저 둔다.
        sans: ["var(--font-display)", "ui-sans-serif", "-apple-system", "sans-serif"],
        // 제목·구조. app/layout.tsx 가 --font-display 로 노출한다.
        display: ["var(--font-display)", "ui-sans-serif", "-apple-system", "sans-serif"],
        // 예전 본문 명조 자리. 명조를 뺀 뒤(#286) globals.css 가 --font-serif 를 본문 고딕으로 잇는다.
        serif: ["var(--font-serif)", "ui-sans-serif", "sans-serif"],
        // 글 제목·소제목. app/layout.tsx 가 --font-title(Hahmlet)로 노출한다.
        title: ["var(--font-title)", "var(--font-display)", "serif"],
        /*
          로고 워드마크. 계측 콘솔에서는 고정폭이 워드마크를 맡는다 —
          june/notes 가 터미널 경로처럼 읽힌다. 별도 --font-logo 를 두지 않고
          --font-jbmono(IBM Plex Mono)를 재사용해 서체를 하나 덜 받는다.
        */
        logo: ["var(--font-jbmono)", "ui-monospace", "monospace"],
      },
      maxWidth: {
        content: "1080px",
        prose: "720px",
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "none" },
        },
      },
      animation: {
        rise: "rise .6s cubic-bezier(.2,.7,.2,1) both",
      },
    },
  },
  plugins: [],
}
