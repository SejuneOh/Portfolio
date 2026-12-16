"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { readingMinutes, type Post } from "../lib/posts"
import { fmtDay } from "../lib/date"
import CropMarks from "./site/cropMarks"

const ALL = "All"

// 태그 필터 줄에 내는 최대 개수 — 많이 쓰인 순. 나머지는 검색으로 찾는다.
const TAG_CAP = 12

/*
  글 목록 — 색인 (#286).

  머리말은 모눈 종이 판 하나에 제목·검색과 현황표를 둔다. 현황표의 수는 모두 실제 집계다.
  그 아래 분류 탭(밑줄)과 태그 필터, 연도별 색인이 온다.

  색인 한 줄: [날짜] [제목 · 요약 · 태그] [분류 · 분량]
  날짜를 왼쪽 고정폭 칸에 세우는 이유는 예전과 같다 — 제목 오른쪽에 붙이면 제목 길이에 따라
  흔들려 시간 축으로 훑을 수 없다.

  예전의 Pinned 라임 카드는 뺐다. 고정 여부 데이터가 없어 "가장 최근 글" 을 그 자리에 두었는데,
  색인에서는 맨 위 줄이 이미 그 글이다.

  필터 셋(분류·태그·검색)은 함께 걸린다. 걸린 결과가 0이면 그렇다고 말하고 필터를 풀 길을 준다.
*/
export default function BlogIndex({
  posts,
  categories,
}: {
  posts: Post[]
  categories: string[]
}) {
  const [category, setCategory] = useState(ALL)
  const [tag, setTag] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of posts) for (const t of p.tags) m.set(t, (m.get(t) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [posts])

  const q = query.trim().toLowerCase()
  const filtered = posts.filter((p) => {
    if (category !== ALL && p.category !== category) return false
    if (tag && !p.tags.includes(tag)) return false
    if (!q) return true
    return [p.title, p.summary, p.category, ...p.tags].some((s) => s?.toLowerCase().includes(q))
  })

  // 연도별로 묶는다. getPosts() 가 날짜 내림차순이므로 등장 순서가 곧 최신순이다.
  const years: { year: string; posts: Post[] }[] = []
  for (const p of filtered) {
    const y = p.date ? fmtDay(p.date).slice(0, 4) : "날짜 없음"
    const last = years[years.length - 1]
    if (last && last.year === y) last.posts.push(p)
    else years.push({ year: y, posts: [p] })
  }

  const countOf = (c: string) =>
    c === ALL ? posts.length : posts.filter((p) => p.category === c).length
  const reset = () => {
    setCategory(ALL)
    setTag(null)
    setQuery("")
  }

  const stats: { k: string; v: React.ReactNode }[] = [
    { k: "글", v: `${posts.length}편` },
    { k: "분류", v: `${Math.max(0, categories.length - 1)}개` },
    { k: "태그", v: `${tagCounts.length}개` },
    { k: "최근 글", v: posts[0]?.date ? fmtDay(posts[0].date) : "—" },
    {
      k: "구독",
      v: (
        <a href="/feed.xml" className="text-accent hover:underline">
          RSS
        </a>
      ),
    },
  ]

  return (
    <>
      <header className="paper grid gap-8 border border-line px-5 py-7 md:grid-cols-[minmax(0,1fr)_260px] md:items-end md:gap-12 md:px-8 md:py-9">
        <CropMarks />
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-jbmono)] text-[13px] font-semibold text-accent">
            INDEX · 글 색인
          </p>
          <h1 className="mt-2 font-title text-[28px] font-semibold leading-[1.25] tracking-[-0.03em] text-ink md:text-[38px]">
            실무에서 부딪힌 문제를
            <br />
            수치와 코드로 기록합니다
          </h1>
          <label htmlFor="post-search" className="sr-only">
            글 검색
          </label>
          <input
            id="post-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="제목·요약·태그로 찾기"
            className="mt-6 h-12 w-full rounded-[10px] border border-control bg-page px-4 text-[16px] text-ink placeholder:text-muted"
          />
        </div>

        <dl aria-label="블로그 현황" className="border-[1.5px] border-ink bg-page px-3 text-[14px]">
          {stats.map((s, i) => (
            <div
              key={s.k}
              className={`flex items-baseline justify-between gap-3 py-2.5 ${
                i < stats.length - 1 ? "border-b border-line" : ""
              }`}
            >
              <dt className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">{s.k}</dt>
              <dd className="font-semibold text-ink">{s.v}</dd>
            </div>
          ))}
        </dl>
      </header>

      {/* 분류 탭. 분류가 하나도 없으면(전체만 있으면) 고를 것이 없어 내지 않는다 */}
      {categories.length > 1 && (
        <nav aria-label="분류" className="mt-8 flex gap-6 overflow-x-auto border-b border-line md:gap-7">
          {categories.map((c) => {
            const on = category === c
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={on}
                className={`shrink-0 py-2.5 text-[15px] transition-colors ${
                  on
                    ? "font-bold text-ink shadow-[inset_0_-2px_0_var(--accent)]"
                    : "text-muted hover:text-ink"
                }`}
              >
                {c === ALL ? "전체" : c}{" "}
                <span className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">
                  {countOf(c)}
                </span>
              </button>
            )
          })}
        </nav>
      )}

      {/*
        태그 필터. 하나만 고른다 — 다시 누르면 풀린다.
        태그는 Notion multi_select 의 자유 문자열이라 공백 없는 긴 값이 들어올 수 있다.
        버튼이 inline-flex 이므로 chip 유틸과 같은 이유로 overflow-wrap:anywhere 를 쓴다 (#214).
      */}
      {tagCounts.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 font-[family-name:var(--font-jbmono)] text-[12px] text-muted">태그</span>
          {tagCounts.slice(0, TAG_CAP).map(([t, n]) => {
            const on = tag === t
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTag(on ? null : t)}
                aria-pressed={on}
                className={`inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border px-3 font-[family-name:var(--font-jbmono)] text-[13px] transition-colors [overflow-wrap:anywhere] ${
                  on
                    ? "border-lime bg-lime text-[color:var(--lime-ink)]"
                    : "border-control text-ink hover:bg-surface-hover"
                }`}
              >
                #{t}
                <span className="opacity-70">{n}</span>
              </button>
            )
          })}
        </div>
      )}

      {posts.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">아직 작성된 글이 없습니다.</p>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center text-sm text-muted">
          <p>조건에 맞는 글이 없습니다.</p>
          <button type="button" onClick={reset} className="mt-3 text-accent underline underline-offset-4">
            필터 모두 풀기
          </button>
        </div>
      ) : (
        <div className="mt-10 space-y-12">
          {years.map(({ year, posts: ps }) => (
            <section
              key={year}
              aria-label={`${year}년 글`}
              className="grid gap-3 md:grid-cols-[96px_minmax(0,1fr)] md:gap-8"
            >
              <h2 className="self-start border-t-2 border-lime pt-2 font-[family-name:var(--font-jbmono)] text-[24px] font-medium leading-none tracking-[-0.02em] text-accent md:text-[30px]">
                {year}
              </h2>
              <div className="min-w-0 border-t border-line">
                {ps.map((p) => (
                  <Link
                    key={p.slug}
                    href={`/writing/${p.slug}`}
                    className="group grid grid-cols-1 gap-x-6 gap-y-1 border-b border-line py-5 md:grid-cols-[64px_minmax(0,1fr)_96px] md:items-baseline"
                  >
                    {p.date ? (
                      <time
                        dateTime={p.date}
                        className="font-[family-name:var(--font-jbmono)] text-[13px] text-muted transition-colors group-hover:text-accent"
                      >
                        {fmtDay(p.date).slice(5)}
                      </time>
                    ) : (
                      <span aria-hidden />
                    )}
                    <span className="min-w-0">
                      {/* 제목·요약은 Notion 자유 문자열이라 긴 토큰을 끊는다 (#214) */}
                      <span className="block break-words text-[19px] font-bold leading-[1.45] text-ink underline-offset-4 group-hover:underline group-hover:decoration-[var(--accent)] group-hover:decoration-2">
                        {p.title}
                      </span>
                      {p.summary && (
                        <span className="mt-1 block break-words text-[15px] leading-[1.65] text-muted">
                          {p.summary}
                        </span>
                      )}
                      {p.tags.length > 0 && (
                        <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-[family-name:var(--font-jbmono)] text-[12px] text-muted">
                          {p.tags.map((t) => (
                            <span key={t} className="[overflow-wrap:anywhere]">
                              #{t}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                    <span className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted md:text-right">
                      {p.category && (
                        <span className="font-semibold text-accent [overflow-wrap:anywhere] md:block">
                          {p.category}
                        </span>
                      )}
                      <span className="ml-3 md:ml-0">{readingMinutes(p)}분</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/*
        구독 안내 — 목록 하단. getPosts() 는 Notion 미설정·실패 시 빈 배열을 반환하므로
        글 0편도 운영 중 도달하는 경로이고, 그때도 구독 경로가 남아야 한다.
      */}
      <div className="mt-14 flex flex-col gap-4 border-t-[3px] border-double border-ink pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">구독</p>
          <p className="mt-1 text-[15px] font-semibold text-ink">새 글을 RSS 리더로 받아보세요</p>
        </div>
        <a href="/feed.xml" className="btn-lime shrink-0">
          /feed.xml →
        </a>
      </div>
    </>
  )
}
