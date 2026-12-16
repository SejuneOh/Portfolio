import "../styles/globals.css"
import type { Metadata, Viewport } from "next"
import { Noto_Sans_KR, IBM_Plex_Mono, Hahmlet } from "next/font/google"
import Providers from "./providers"
import { SITE_URL, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION } from "../lib/site"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"

/*
  서체 세 갈래 (#286).
    --font-display  본문·구조 — Noto Sans KR. 긴 글을 고딕 18px 로 읽는다(기획 조사 결과)
    --font-jbmono   라벨·숫자·코드 — IBM Plex Mono
    --font-title    글 제목·소제목 — Hahmlet

  이전에는 읽는 자리를 명조(Gowun Batang, --font-serif)로 두었다. 기획 조사에서 화면 본문은
  고딕이 낫다고 정해 명조를 뺐다. --font-serif 를 참조하던 자리(케이스 상세 등)는
  globals.css 에서 --font-serif 를 --font-display 로 이어 두어 그대로 고딕이 된다.

  한글을 포함한 서체는 preload 를 끈다. 한글 unicode-range 조각이 수백 개라 preload 가
  켜져 있으면 그 전부에 <link rel="preload"> 가 붙는다(이전 홈에서 378건 확인).
  subsets 에 "korean" 은 넣을 수 없다 — next/font 가 latin 계열만 노출한다. 그래도
  Google 이 내려주는 CSS 에 한글 unicode-range 블록이 함께 들어온다.
*/
const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-display",
  display: "swap",
  preload: false,
})

/*
  변수 이름(--font-jbmono)은 JetBrains Mono 시절 그대로다. 참조하는 자리가 여러 파일에
  흩어져 있어 이름을 바꾸면 전부 고쳐야 한다. 지금 수가 궁금하면 센다:

    git grep -l -- "--font-jbmono" -- app components lib styles tailwind.config.js
*/
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jbmono",
  display: "swap",
})

const hahmlet = Hahmlet({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-title",
  display: "swap",
  preload: false,
})

/*
  첫 페인트 전에 테마를 정한다. 사용자가 머리말 버튼으로 고른 값(localStorage "theme")이
  있으면 html[data-theme] 에 붙이고, 없으면 붙이지 않아 시스템 설정(prefers-color-scheme)을
  따른다. React 가 붙기 전에 돌아야 깜빡이지 않으므로 인라인 스크립트로 둔다.
  localStorage 접근이 막힌 환경(사생활 보호 모드 등)에서는 조용히 시스템 설정을 따른다.
*/
const THEME_INIT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`

// 파비콘/터치 아이콘은 app/icon.svg · app/apple-icon 파일 컨벤션으로 자동 주입된다.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: "/",
    types: { "application/rss+xml": "/feed.xml" },
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "ko_KR",
    url: SITE_URL,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${plexMono.variable} ${hahmlet.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        {/*
          계측 둘은 서로 다른 것을 센다 — Analytics 는 방문자·페이지뷰,
          SpeedInsights 는 실제 방문자가 겪은 Web Vitals(LCP·INP·CLS).

          둘 다 Vercel 대시보드에서 해당 기능을 켜야 스크립트 경로가 생긴다.
          꺼져 있으면 이 컴포넌트는 렌더되지만 비콘이 나가지 않는다.
        */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
