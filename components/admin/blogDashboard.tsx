"use client"

import { useState } from "react"
import type { BlogStats } from "../../lib/blogStats"

function Tile({
  label,
  value,
  sub,
  emphasis,
}: {
  label: string
  value: string
  sub?: string
  emphasis?: boolean
}) {
  return (
    <div
      className={`rounded-lg border bg-surface px-4 py-3.5 ${
        emphasis ? "border-lime/60" : "border-line"
      }`}
    >
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className={`proof mt-2 ${emphasis ? "text-lime" : "text-fg"}`}>{value}</p>
      {sub && <p className="mt-1.5 text-xs text-muted">{sub}</p>}
    </div>
  )
}

const monthLabel = (m: string) => `${Number(m.slice(5))}월`

function MonthlyChart({ monthly }: { monthly: BlogStats["monthly"] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 600
  const H = 180
  const padL = 28
  const padB = 24
  const padT = 14
  const max = Math.max(1, ...monthly.map((m) => m.total))
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.ceil(max / 2), max]
  const slot = (W - padL) / monthly.length
  const barW = Math.min(18, slot - 12)
  const y = (v: number) => H - padB - (v / max) * (H - padB - padT)
  const r = 4

  const active = hover === null ? null : monthly[hover]

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="월별 글 작성 수, 최근 12개월">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={padL - 8} y={y(t)} dy="0.35em" textAnchor="end" className="fill-muted font-mono text-[10.5px]">
              {t}
            </text>
          </g>
        ))}
        {monthly.map((m, i) => {
          const cx = padL + slot * i + slot / 2
          const top = y(m.total)
          const h = H - padB - top
          const x = cx - barW / 2
          return (
            <g key={m.month}>
              {m.total > 0 && (
                <path
                  d={`M${x},${H - padB} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${H - padB} Z`}
                  fill="var(--lime)"
                  opacity={hover === null || hover === i ? 1 : 0.35}
                  style={{ transition: "opacity 120ms" }}
                />
              )}
              {h === 0 && <line x1={x} x2={x + barW} y1={H - padB} y2={H - padB} stroke="var(--border)" strokeWidth={2} />}
              <text x={cx} y={H - 6} textAnchor="middle" className="fill-muted font-mono text-[10.5px]">
                {monthLabel(m.month)}
              </text>
              <rect
                x={padL + slot * i}
                y={padT}
                width={slot}
                height={H - padT}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              >
                <title>{`${m.month} · ${m.total}편 (발행 ${m.published})`}</title>
              </rect>
            </g>
          )
        })}
      </svg>
      {active && hover !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 rounded-md border border-line bg-page px-2.5 py-1.5 text-xs shadow-lg"
          style={{ left: `${((padL + slot * hover + slot / 2) / W) * 100}%`, top: 0 }}
        >
          <p className="font-mono text-muted">{active.month}</p>
          <p className="mt-0.5 text-fg">
            {active.total}편 <span className="text-muted">· 발행 {active.published} · 초안 {active.total - active.published}</span>
          </p>
        </div>
      )}
    </div>
  )
}

function CategoryBars({ categories }: { categories: BlogStats["categories"] }) {
  const max = Math.max(1, ...categories.map((c) => c.count))
  const shown = categories.slice(0, 6)
  const rest = categories.slice(6).reduce((s, c) => s + c.count, 0)
  const rows = rest > 0 ? [...shown, { name: "기타", count: rest }] : shown
  return (
    <ul className="space-y-2.5">
      {rows.map((c) => (
        <li key={c.name} className="grid grid-cols-[88px_1fr_28px] items-center gap-3 text-sm">
          <span className="truncate text-muted" title={c.name}>{c.name}</span>
          <span className="h-2 rounded-full bg-line/60">
            <span
              className="block h-2 rounded-full bg-lime"
              style={{ width: `${(c.count / max) * 100}%` }}
              title={`${c.name} ${c.count}편`}
            />
          </span>
          <span className="text-right font-mono text-xs text-fg">{c.count}</span>
        </li>
      ))}
    </ul>
  )
}

export default function BlogDashboard({ stats }: { stats: BlogStats }) {
  const lastText =
    stats.daysSinceLast === null
      ? "—"
      : stats.daysSinceLast === 0
        ? "오늘"
        : `${stats.daysSinceLast}일 전`

  return (
    <section className="mt-8 grid gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="전체 글" value={String(stats.total)} sub={`발행 ${stats.published}`} />
        <Tile
          label="검토 대기"
          value={String(stats.drafts)}
          sub={stats.drafts > 0 ? "초안 · 발행 전" : "모두 발행됨"}
          emphasis={stats.drafts > 0}
        />
        <Tile label="마지막 발행" value={lastText} sub={stats.lastPublished || "발행 글 없음"} />
        <Tile label="이번 달" value={`${stats.thisMonth}편`} sub="작성일 기준" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-fg">월별 작성 수</h2>
            <span className="font-mono text-xs text-muted">최근 12개월 · 작성일 기준</span>
          </div>
          <div className="mt-3">
            <MonthlyChart monthly={stats.monthly} />
          </div>
          <details className="mt-2 text-xs text-muted">
            <summary className="cursor-pointer select-none hover:text-fg">표로 보기</summary>
            <table className="mt-2 w-full font-mono">
              <thead>
                <tr className="text-left">
                  <th className="py-1 font-normal">월</th>
                  <th className="py-1 text-right font-normal">전체</th>
                  <th className="py-1 text-right font-normal">발행</th>
                </tr>
              </thead>
              <tbody>
                {stats.monthly.map((m) => (
                  <tr key={m.month} className="border-t border-line">
                    <td className="py-1">{m.month}</td>
                    <td className="py-1 text-right text-fg">{m.total}</td>
                    <td className="py-1 text-right">{m.published}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-fg">카테고리</h2>
          <div className="mt-4">
            {stats.categories.length ? (
              <CategoryBars categories={stats.categories} />
            ) : (
              <p className="text-sm text-muted">글이 없습니다.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
