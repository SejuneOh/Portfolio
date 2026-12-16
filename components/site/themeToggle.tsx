"use client"

import { useSyncExternalStore } from "react"

/*
  라이트·다크 전환 버튼 (#286).

  기본은 시스템 설정을 따른다. 사용자가 이 버튼을 누르면 그 선택을 localStorage("theme")에
  남기고 html[data-theme] 를 바꾼다 — globals.css 가 그 속성으로 팔레트를 고른다.
  첫 페인트 전 적용은 app/layout.tsx 의 인라인 스크립트가 맡는다. 여기서는 누를 때만 바꾼다.

  지금 어두운지는 DOM 에서 읽는다(data-theme 가 있으면 그것, 없으면 시스템 설정).
  서버 렌더에서는 알 수 없으므로 아이콘 대신 같은 크기의 빈 원을 그려 자리가 흔들리지 않게 한다.
*/
function readDark(): boolean {
  const t = document.documentElement.dataset.theme
  if (t === "dark") return true
  if (t === "light") return false
  return window.matchMedia("(prefers-color-scheme: dark)").matches
}

function subscribe(onChange: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)")
  mq.addEventListener("change", onChange)
  const ob = new MutationObserver(onChange)
  ob.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
  return () => {
    mq.removeEventListener("change", onChange)
    ob.disconnect()
  }
}

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, readDark, () => null)

  const toggle = () => {
    const next = readDark() ? "light" : "dark"
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem("theme", next)
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"}
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-surface-hover ${className}`}
    >
      {dark === null ? null : dark ? (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        </svg>
      )}
    </button>
  )
}
