"use client"

import { useEffect, useState } from "react"
import { chapterFill } from "./chapterFill"

interface Chapter {
  id: string
  text: string
}

/*
  장 진행 막대 (#286). 예전 목차(Toc)를 대신한다.

  글의 소제목(h2)마다 한 칸. 칸 아래 막대가 그 장을 읽은 만큼 채워진다. 지금 읽는 장은 진하게.
  데스크톱은 장 이름을 모두 보여 주고(넘치면 말줄임), 모바일은 지금 장 이름 한 줄과 칸만 보여 준다.
  숫자는 쓰지 않는다 — 장 번호를 숫자로 다는 표현은 시안 단계에서 세 번 기각됐다.

  장 하나의 범위: 그 소제목 위치부터 다음 소제목(마지막 장은 endId 요소) 위치까지.
  채움 = (읽는 선 − 장 시작) / 장 길이. 읽는 선은 화면 위에서 OFFSET 만큼 내려온 위치다 —
  막대 자신이 위를 가리므로 화면 맨 위로 재면 제목이 막대 뒤에 숨은 뒤에야 다음 장으로 넘어간다.
  글이 짧거나 마지막 장이 짧아 그 선이 글 끝에 닿지 못하면, 마지막 한 화면 구간에서 선을 글 끝까지
  당겨 맨 아래에서는 모든 칸이 다 찬다. 스크롤할 거리가 없으면 처음부터 다 찬다. 계산은 chapterFill.ts.

  계산은 스크롤·리사이즈 때 requestAnimationFrame 으로 한 번만 돈다. 상태는 칸별 채움 배열 하나다.
*/
const OFFSET = 120

export default function ChapterBar({ chapters, endId }: { chapters: Chapter[]; endId: string }) {
  const [fill, setFill] = useState<number[]>(() => chapters.map(() => 0))

  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const tops = chapters.map((c) => {
        const el = document.getElementById(c.id)
        return el ? el.getBoundingClientRect().top + window.scrollY : Infinity
      })
      const end = document.getElementById(endId)
      const scrollHeight = document.documentElement.scrollHeight
      const endTop = end ? end.getBoundingClientRect().top + window.scrollY : scrollHeight
      setFill(
        chapterFill({
          scrollY: window.scrollY,
          viewport: window.innerHeight,
          scrollHeight,
          offset: OFFSET,
          tops,
          endTop,
        }),
      )
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    // 이미지가 늦게 불러와져 글 높이가 바뀌면 스크롤 없이도 다시 잰다
    const ro = new ResizeObserver(onScroll)
    ro.observe(document.body)
    return () => {
      ro.disconnect()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [chapters, endId])

  if (chapters.length < 2) return null

  // 지금 장 = 채움이 시작된 마지막 장. 아직 첫 장 전이면 첫 장을 흐리게 보여 준다.
  let active = -1
  fill.forEach((f, i) => {
    if (f > 0) active = i
  })
  const current = chapters[Math.max(0, active)]

  return (
    <nav
      aria-label="이 글의 장"
      className="sticky top-0 z-30 -mx-5 border-b border-line bg-page/95 px-5 py-2.5 backdrop-blur md:-mx-6 md:px-6 print:hidden"
    >
      {/* 모바일 — 지금 장 이름 한 줄 + 칸 */}
      <div className="md:hidden">
        <p
          className={`truncate text-[13px] ${active >= 0 ? "font-semibold text-ink" : "text-muted"}`}
          aria-live="polite"
        >
          {current.text}
        </p>
        <div className="mt-1.5 flex gap-1.5">
          {chapters.map((c, i) => (
            <a
              key={c.id}
              href={`#${c.id}`}
              aria-label={c.text}
              className="flex h-4 flex-1 items-center"
            >
              <Track value={fill[i] ?? 0} />
            </a>
          ))}
        </div>
      </div>

      {/* 데스크톱 — 칸마다 장 이름 */}
      <ol
        className="hidden list-none gap-5 md:grid"
        style={{ gridTemplateColumns: `repeat(${chapters.length}, minmax(0, 1fr))` }}
      >
        {chapters.map((c, i) => {
          const on = i === active
          return (
            <li key={c.id} className="min-w-0">
              <a href={`#${c.id}`} className="block">
                <span
                  className={`block truncate text-[13px] transition-colors ${
                    on ? "font-semibold text-ink" : "text-muted hover:text-ink"
                  }`}
                  aria-current={on ? "location" : undefined}
                >
                  {c.text}
                </span>
                <span className="mt-1.5 block">
                  <Track value={fill[i] ?? 0} />
                </span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Track({ value }: { value: number }) {
  return (
    <span aria-hidden className="block h-[3px] w-full overflow-hidden rounded-full bg-line">
      <span
        className="block h-full origin-left rounded-full bg-lime transition-transform duration-150 ease-out motion-reduce:transition-none"
        style={{ transform: `scaleX(${value})` }}
      />
    </span>
  )
}
