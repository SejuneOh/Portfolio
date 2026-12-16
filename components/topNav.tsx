"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { NAV, CONTACT, isNavActive } from "../lib/nav"
import Logo from "./site/logo"
import ThemeToggle from "./site/themeToggle"

// 사이드바에서 옮겨 온 아이콘. 사이드바 삭제와 함께 잃지 않도록 여기서 계속 쓴다.
function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
      <path d="M12 .5C5.7.5.5 5.7.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2 1-.3 2-.4 3-.4s2 .1 3 .4c2.3-1.6 3.3-1.2 3.3-1.2.7 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.7 18.3.5 12 .5z" />
    </svg>
  )
}

/*
  데스크톱(md+) 머리말 (#286). 모바일은 MobileHeader 가 담당한다.

  왼쪽 로고(june/notes), 오른쪽 메뉴 · 문의 · GitHub · 라이트/다크 전환.
  현재 페이지는 색 대신 강조색 밑줄로 알린다 — 색만으로 구분하지 않는다.
  예전 계측 라벨 바(테두리 판 + 라임 칩)는 걷어냈다. 종이 지면에서는 판이 없어도 구분선 하나로 충분하다.
*/
export default function TopNav() {
  const pathname = usePathname()
  const items = [...NAV, CONTACT]

  return (
    <nav aria-label="주 메뉴" className="hidden md:block print:hidden">
      <div className="flex items-center justify-between gap-6 border-b border-line py-2.5">
        <Logo />

        <div className="flex items-center gap-6">
          <ul className="flex list-none items-center gap-6">
            {items.map((n) => {
              const active = isNavActive(pathname, n.href)
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "py-1.5 text-[15px] font-semibold text-ink shadow-[inset_0_-2px_0_var(--accent)]"
                        : "py-1.5 text-[15px] text-muted transition-colors hover:text-ink"
                    }
                  >
                    {n.label}
                  </Link>
                </li>
              )
            })}
          </ul>
          <a
            href="https://github.com/SejuneOh"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="inline-flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-ink"
          >
            <GitHubIcon />
          </a>
          <ThemeToggle />
        </div>
      </div>
    </nav>
  )
}
