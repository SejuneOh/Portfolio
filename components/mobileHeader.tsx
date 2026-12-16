"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { NAV, CONTACT, isNavActive } from "../lib/nav"
import ProtectedEmail from "./protectedEmail"
import Logo from "./site/logo"
import ThemeToggle from "./site/themeToggle"

// 모바일(md 미만) 전용 상단 바 + 햄버거 드로어.
// 데스크톱에서는 렌더 자체를 숨긴다(md:hidden). TopNav 가 데스크톱을 담당.
//
// 드로어에는 Contact 를 함께 나열한다 — 데스크톱은 우측 버튼으로 두지만
// 여기에는 버튼 자리가 없어서, 빼면 모바일에서 Contact 로 가는 경로가 사라진다.
const DRAWER_NAV = [...NAV, CONTACT]

/*
  하위 페이지에서 돌아갈 상위를 현재 경로로 판정한다.
  `/writing/어떤글` → Writing, `/work/어떤것` → Work.
  홈은 제외하고, 경계는 `href + "/"` 로 본다 — 단순 startsWith 를 쓰면
  가정상 `/writingfoo` 같은 경로도 `/writing` 의 하위로 잡힌다.
*/
function findParent(pathname: string) {
  return DRAWER_NAV.find(
    (n) => n.href !== "/" && pathname !== n.href && pathname.startsWith(`${n.href}/`),
  )
}

export default function MobileHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  /*
    라우트가 바뀌면 닫는다. **effect 가 아니라 렌더 중에 조정한다** (#102).

    useEffect 로 하면 화면이 두 번 그려진다 — 새 경로를 열린 상태로 한 번 그리고,
    effect 가 돈 뒤 닫힌 상태로 다시 그린다. 그 사이가 눈에 보일 수 있다.
    렌더 중에 바꾸면 React 가 그리기 전에 즉시 다시 실행한다.

    eslint-config-next 16 이 react-hooks/set-state-in-effect 로 이것을 잡았다.
    규칙을 끄지 않고 React 문서의 "Adjusting some state when a prop changes" 를 따른다.
  */
  const [prevPathname, setPrevPathname] = useState(pathname)
  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    setOpen(false)
  }

  // 열렸을 때: body 스크롤 잠금 + Esc 로 닫기
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  const parent = findParent(pathname)

  return (
    <div className="md:hidden print:hidden">
      {/*
        데스크톱 TopNav 와 같은 계측기 라벨 바. 흰 표면 프레임이 없어졌으므로(#180)
        이 헤더가 스스로 테두리와 판 배경을 갖는다.

        sticky 는 쓰지 않는다 — 계측 배경이 fixed 로 깔려 있어 고정 헤더까지 겹치면
        스크롤 중 레이어가 셋이 된다. 모바일에서 그 비용을 낼 이유가 없다.
      */}
      <header className="flex items-center justify-between gap-2 border-b border-line py-1.5">
        {/* 좌 — 하위 페이지면 백링크, 아니면 로고 */}
        {parent ? (
          /*
            고정폭은 IBM Plex Mono(--font-jbmono)를 쓴다. 변수 이름은 JetBrains Mono
            시절 그대로다 — 이유는 globals.css·app/layout.tsx 주석에 있다.
            Tailwind 의 font-mono 는 기본 테마의 시스템 고정폭 스택이라
            이 디자인의 고정폭이 아니다.

            색은 잉크다. 이 컴포넌트는 md:hidden 이라 hover 가 도달하지 않는 터치 환경이
            기본이고, 이 링크가 하위 페이지에서 상위로 가는 유일한 경로다.
          */
          <Link
            href={parent.href}
            className="font-[family-name:var(--font-jbmono)] text-xs text-ink"
          >
            ← {parent.label}
          </Link>
        ) : (
          <Logo />
        )}

        {/*
          우 — 햄버거. 보이는 원은 38px 이고, 버튼 자체를 44px 로 잡아
          터치 타깃 최소치를 채운다(38px 원만 두면 미달).
        */}
        <div className="flex items-center">
        <ThemeToggle className="border-transparent" />
        <button
          type="button"
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-11 w-11 items-center justify-center"
        >
          <span className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-surface-hover">
            {open ? (
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </span>
        </button>
        </div>
      </header>

      {/* 드로어 오버레이 — 열림 상태 관리는 기존 로직 그대로다 */}
      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="메뉴 닫기"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <nav className="absolute right-0 top-0 flex h-full w-72 max-w-[80%] flex-col border-l border-line bg-surface p-6 shadow-xl">
            <span className="eyebrow mb-4 text-muted">Menu</span>
            {DRAWER_NAV.map((n) => {
              const active = isNavActive(pathname, n.href)
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? "page" : undefined}
                  /*
                    활성 표시를 색이 아니라 라임 밑줄로 한다.
                    --accent 가 잉크가 되면서 text-accent 와 text-fg 가 같은 색이라
                    기존의 색 대비로는 활성 항목이 구분되지 않는다.
                  */
                  className={`w-fit py-2 text-lg font-bold tracking-wide transition-colors ${
                    active
                      ? "border-b-2 border-lime text-ink"
                      : "text-fg hover:text-muted"
                  }`}
                >
                  {n.label}
                </Link>
              )
            })}
            <div className="mt-auto space-y-1.5 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
              <p>Email. <ProtectedEmail /></p>
              <p>
                <a href="https://github.com/SejuneOh" target="_blank" rel="noopener noreferrer" className="hover:text-ink">
                  GitHub ↗
                </a>
              </p>
              <p>Location. Seoul, Korea</p>
            </div>
          </nav>
        </div>
      )}
    </div>
  )
}
