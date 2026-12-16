import type { Metadata } from "next"
import Link from "next/link"

import ResumeForm from "../../../components/admin/resumeForm"
import { getResume, type ResumeVariant } from "../../../lib/notionResume"

export const metadata: Metadata = {
  title: "이력서 관리",
  robots: { index: false, follow: false },
}

/*
  저장 직후 방금 쓴 값이 보여야 하므로 캐시를 쓰지 않는다 (#262 3단계).
  getResume(true) 도 no-store 로 읽는다 — ISR 캐시가 남아 있으면 "저장했는데 옛 값이
  보인다" 가 되고, 그러면 저장이 실패한 것과 구별할 수 없다.
*/
export const dynamic = "force-dynamic"

const TABS = [
  { v: "public", label: "공개용", desc: "/about · /about/resume 에 보이고 검색엔진에 색인됩니다. 내부 정보가 있으면 저장되지 않습니다." },
  { v: "private", label: "상세용", desc: "만료 링크로만 열리는 상세 이력서입니다. 수치와 프로젝트 세부를 담아도 됩니다." },
] as const

export default async function AdminResume({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams
  const variant: ResumeVariant = v === "private" ? "private" : "public"
  const { data, source } = await getResume(true, variant)
  const tab = TABS.find((t) => t.v === variant)!

  return (
    <main className="mx-auto max-w-[1480px] px-6 py-16">
      <Link href="/admin" className="font-mono text-xs text-muted hover:text-accent">
        ← Admin
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fg">이력서</h1>
          <p className="mt-2 text-sm text-muted">{tab.desc}</p>
        </div>
        <nav role="tablist" aria-label="이력서 판" className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {TABS.map((t) => (
            <Link
              key={t.v}
              href={`/admin/resume?v=${t.v}`}
              role="tab"
              aria-selected={t.v === variant}
              className={`rounded-md px-4 py-1.5 text-sm ${
                t.v === variant ? "bg-page text-fg shadow-sm" : "text-muted hover:text-fg"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mt-8">
        <ResumeForm
          key={variant}
          data={data}
          variant={variant}
          source={source.from === "notion" ? "notion" : source.reason}
        />
      </div>
    </main>
  )
}
