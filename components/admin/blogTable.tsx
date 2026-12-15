"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import type { AdminPost } from "../../lib/postsData"
import BlogRowActions from "./blogRowActions"

const PAGE_SIZE = 10

type Filter = "all" | "published" | "draft"

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "draft", label: "검토 대기" },
  { key: "published", label: "발행됨" },
]

export function StatusBadge({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs text-fg">
      <span className="h-1.5 w-1.5 rounded-full bg-lime" />
      발행됨
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-control px-2.5 py-0.5 text-xs text-muted">
      <span className="h-1.5 w-1.5 rounded-full border border-muted" />
      초안
    </span>
  )
}

function pageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const set = new Set([1, total, current - 1, current, current + 1])
  const nums = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const out: (number | "…")[] = []
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("…")
    out.push(n)
  })
  return out
}

export default function BlogTable({ posts }: { posts: AdminPost[] }) {
  const [filter, setFilter] = useState<Filter>(() =>
    posts.some((p) => !p.published) ? "draft" : "all"
  )
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)

  const counts = {
    all: posts.length,
    published: posts.filter((p) => p.published).length,
    draft: posts.filter((p) => !p.published).length,
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return posts.filter((p) => {
      if (filter === "published" && !p.published) return false
      if (filter === "draft" && p.published) return false
      if (!q) return true
      return [p.title, p.summary, p.category, p.slug, ...p.tags].some((s) =>
        s.toLowerCase().includes(q)
      )
    })
  }, [posts, filter, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, totalPages)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="상태로 거르기" className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => {
                setFilter(f.key)
                setPage(1)
              }}
              className={`rounded-md px-3.5 py-1.5 text-sm transition-colors ${
                filter === f.key ? "bg-page text-fg shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              {f.label}
              <span className={`ml-1.5 font-mono text-xs ${f.key === "draft" && counts.draft > 0 ? "text-lime" : "text-muted"}`}>
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(1)
          }}
          placeholder="제목·요약·태그 검색"
          aria-label="글 검색"
          className="w-full rounded-md border border-control bg-surface px-3 py-2 text-sm text-fg placeholder:text-muted focus-visible:ring-2 focus-visible:ring-lime focus-visible:outline-none sm:w-64"
        />
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          {posts.length === 0
            ? "아직 글이 없습니다. “+ 새 글”로 작성하세요."
            : "조건에 맞는 글이 없습니다."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg border border-line">
          {rows.map((p) => (
            <li
              key={p.id}
              className={`grid gap-3 px-5 py-4 transition-colors hover:bg-surface md:grid-cols-[1fr_auto] md:items-center ${
                p.published ? "" : "border-l-2 border-l-lime/70"
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge published={p.published} />
                  <time className="font-mono text-xs text-muted">{p.date || "날짜 없음"}</time>
                  {p.category && <span className="font-mono text-xs text-muted">· {p.category}</span>}
                </div>
                <Link
                  href={`/admin/blog/${p.id}/edit`}
                  className="mt-1.5 block text-base font-semibold text-fg hover:underline"
                >
                  {p.title}
                </Link>
                {p.summary && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{p.summary}</p>}
                {p.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.tags.map((t) => (
                      <span key={t} className="chip">{t}</span>
                    ))}
                  </div>
                )}
              </div>
              <BlogRowActions id={p.id} title={p.title} published={p.published} />
            </li>
          ))}
        </ul>
      )}

      {filtered.length > PAGE_SIZE && (
        <nav aria-label="페이지" className="mt-5 flex items-center justify-between gap-3 text-sm">
          <span className="font-mono text-xs text-muted">
            {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} / {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 1}
              className="rounded-md border border-control px-3 py-1.5 text-muted hover:text-fg disabled:opacity-40"
            >
              이전
            </button>
            {pageList(current, totalPages).map((n, i) =>
              n === "…" ? (
                <span key={`gap${i}`} className="px-2 text-muted">…</span>
              ) : (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPage(n)}
                  aria-current={n === current ? "page" : undefined}
                  className={`min-w-9 rounded-md px-2.5 py-1.5 font-mono ${
                    n === current ? "bg-lime text-[color:var(--lime-ink)]" : "text-muted hover:bg-surface hover:text-fg"
                  }`}
                >
                  {n}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current === totalPages}
              className="rounded-md border border-control px-3 py-1.5 text-muted hover:text-fg disabled:opacity-40"
            >
              다음
            </button>
          </div>
        </nav>
      )}
    </section>
  )
}
