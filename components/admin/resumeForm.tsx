"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { saveResumeAction } from "../../app/admin/resume/actions"
import type { ResumeData } from "../../lib/resumeData"
import { formToResume, type ResumeFormResult } from "../../lib/resumeFormData"
import { checkResumeRules } from "../../lib/resumeRules"
import { findSensitive } from "../../lib/resumeSensitive"
import { encodeResume } from "../../lib/resumeText"
import CareerEditor from "./careerEditor"
import { Field, fieldCls, labelCls } from "./formFields"
import ResumePreview from "./resumePreview"
import { useToast } from "./toast"

/*
  이력서 편집 폼 (#262 3단계).

  ## 여는 것과 잠근 것

  **잠금(코드 소유)** — 섹션 구성과 순서, 연도 칸 정렬, 강조는 항목당 하나, 칩은 측정값 전용,
  A4 인쇄 조판. 이 폼에는 그것을 바꿀 입력칸이 없다. 내용이 임의로 늘면 인쇄가 조용히
  3쪽이 되고(#226 이 2쪽에 맞춘 것), 강조를 여럿 달면 #256 이 없앤 문제가 돌아온다.

  **여는 것** — 머리말·지표 3개·핵심 역량·경력·사이드·학력의 글자.

  ## 편집과 미리보기

  경력은 칸으로 편집하고(CareerEditor), 나머지 반복 항목은 한 줄이 한 항목인 글상자다.
  입력할 때마다 저장 액션과 같은 변환(formToResume)과 규칙 검사(checkResumeRules)를 돌려
  오른쪽에 실제 이력서 컴포넌트로 그린다. 저장 전에 결과와 규칙 위반을 볼 수 있다.
*/

const HELP = "font-normal normal-case tracking-normal text-muted/80"

function Area({
  label,
  hint,
  name,
  rows,
  defaultValue,
  placeholder,
}: {
  label: string
  hint: string
  name: string
  rows: number
  defaultValue?: string
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className={labelCls}>
        {label} <span className={HELP}>— {hint}</span>
      </span>
      <textarea
        name={name}
        rows={rows}
        className={`${fieldCls} font-mono text-[13px] leading-relaxed`}
        defaultValue={defaultValue}
        placeholder={placeholder}
      />
    </label>
  )
}

function Section({ id, title, hint, children }: { id: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-xl border border-line bg-surface/40 p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-fg">{title}</h2>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  )
}

const SECTIONS = [
  ["sec-header", "머리말"],
  ["sec-metrics", "지표"],
  ["sec-skills", "핵심 역량"],
  ["sec-career", "경력"],
  ["sec-etc", "사이드 · 학력"],
] as const

export default function ResumeForm({
  data,
  source,
  variant,
}: {
  data: ResumeData
  source: string
  variant: "public" | "private"
}) {
  const router = useRouter()
  const { show, node } = useToast()
  const formRef = useRef<HTMLFormElement>(null)
  const [saving, setSaving] = useState(false)
  const [pane, setPane] = useState<"edit" | "preview">("edit")
  /*
    막지는 않지만 알릴 것 (#262 4단계). 토스트는 사라지므로 분량 경고처럼 **읽고 판단할**
    내용은 화면에 남긴다.
  */
  const [savedWarnings, setSavedWarnings] = useState<string[]>([])
  /*
    미리보기 상태. 읽을 수 없는 입력(칸이 너무 많은 줄 등)일 때도 미리보기가 사라지지 않게
    마지막으로 읽을 수 있던 내용(lastGood)을 따로 둔다.
  */
  const [view, setView] = useState<{ parsed: ResumeFormResult; lastGood: ResumeData }>(() => ({
    parsed: { ok: true, data },
    lastGood: data,
  }))
  const text = encodeResume(data)

  function refresh(form: HTMLFormElement) {
    const r = formToResume(new FormData(form))
    setView((v) => ({ parsed: r, lastGood: r.ok ? r.data : v.lastGood }))
  }
  // 경력 편집기는 숨은 입력값을 바꾸므로 input 이벤트가 오지 않는다. 다시 그려진 다음 프레임에 읽는다.
  const refreshAfterPaint = () =>
    requestAnimationFrame(() => {
      if (formRef.current) refresh(formRef.current)
    })

  const parsed = view.parsed
  const report = useMemo(() => {
    if (!parsed.ok) return null
    const r = checkResumeRules(parsed.data)
    // 공개용은 내부 정보가 있으면 저장이 막힌다. 서버는 환경변수 금지어까지 더 본다 (#284).
    if (variant === "public") return { ...r, errors: [...r.errors, ...findSensitive(parsed.data, [])] }
    return r
  }, [parsed, variant])
  const problems = parsed.ok ? [] : parsed.problems
  const blocking = problems.length + (report?.errors.length ?? 0)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    if (blocking > 0) {
      show("error", `저장 전에 고칠 것이 ${blocking}건 있습니다. 오른쪽 검사 결과를 보세요.`)
      setPane("preview")
      return
    }
    const formData = new FormData(e.currentTarget)
    setSaving(true)
    try {
      const res = await saveResumeAction(formData)
      setSavedWarnings(res.warnings ?? [])
      show(res.ok ? "success" : "error", res.message || "저장에 실패했습니다.")
      if (res.ok) router.refresh()
    } catch {
      setSavedWarnings([])
      show("error", "저장에 실패했습니다. 시간 초과 또는 네트워크 오류일 수 있어요. 잠시 후 다시 시도해주세요.")
    }
    setSaving(false)
  }

  const warnings = report?.warnings ?? []

  return (
    <div className="relative">
      <p className="mb-5 rounded-md border border-line px-3 py-2 text-xs text-muted">
        {source === "notion"
          ? "Notion 에서 읽은 내용입니다. 저장하면 Notion 이 갱신되고 화면이 즉시 반영됩니다."
          : `아직 Notion 에서 읽지 못했습니다 (${source}). 아래는 코드 폴백 내용이며, 저장하면 이 내용이 Notion 에 처음 기록됩니다.`}
      </p>

      <div role="tablist" className="mb-4 flex gap-1 rounded-lg border border-line bg-surface p-1 xl:hidden">
        {(["edit", "preview"] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={pane === p}
            onClick={() => setPane(p)}
            className={`flex-1 rounded-md px-3 py-1.5 text-sm ${pane === p ? "bg-page text-fg" : "text-muted"}`}
          >
            {p === "edit" ? "편집" : `미리보기${blocking ? ` · 오류 ${blocking}` : ""}`}
          </button>
        ))}
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={pane === "preview" ? "hidden xl:block" : ""}>
          <nav className="mb-4 flex flex-wrap gap-1.5 text-xs">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="rounded-full border border-line px-3 py-1 text-muted hover:border-control hover:text-fg">
                {label}
              </a>
            ))}
          </nav>

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            onInput={(e) => refresh(e.currentTarget)}
            className="grid gap-5"
          >
            <input type="hidden" name="variant" value={variant} />
            <Section id="sec-header" title="머리말">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="아이브로우" name="eyebrow" required defaultValue={data.header.eyebrow} />
                <Field label="이름" name="name" required defaultValue={data.header.name} />
              </div>
              <Field label="이름 아래 한 줄" name="nameSub" required defaultValue={data.header.nameSub} />
              <label className="block">
                <span className={labelCls}>
                  소개 문단 <span className={HELP}>— 굵은 강조도 수치도 쓰지 않는다</span>
                </span>
                <textarea name="tagline" rows={3} className={fieldCls} defaultValue={data.header.tagline} />
              </label>
              <Area
                label="연락처"
                hint="한 줄에 하나 · `글자 | 주소(선택)`"
                name="contacts"
                rows={3}
                defaultValue={text.contacts}
                placeholder={"me@example.com | mailto:me@example.com\n경력 7년 6개월"}
              />
            </Section>

            <Section id="sec-metrics" title="지표 띠" hint="3칸 고정">
              {[0, 1, 2].map((i) => {
                const m = data.metrics[i]
                return (
                  <div key={i} className="grid gap-3 rounded-md border border-line p-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label={`${i + 1}. 앞 (흐리게)`} name={`metric${i}From`} defaultValue={m?.from} />
                      <Field label="값" name={`metric${i}Value`} required defaultValue={m?.value} />
                      <Field label="뒤 (흐리게)" name={`metric${i}After`} defaultValue={m?.after} />
                    </div>
                    <div className="flex flex-wrap gap-5 text-xs text-muted">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name={`metric${i}Arrow`} defaultChecked={m?.arrow} />
                        앞과 값 사이에 화살표
                      </label>
                      <label className="flex items-center gap-2">
                        <input type="checkbox" name={`metric${i}AfterSmall`} defaultChecked={m?.afterSmall} />
                        뒤를 더 작게 (% 같은 단위)
                      </label>
                    </div>
                    <Area
                      label="설명"
                      hint="한 줄 또는 두 줄"
                      name={`metric${i}Label`}
                      rows={2}
                      defaultValue={(m?.label || []).join("\n")}
                    />
                  </div>
                )
              })}
            </Section>

            <Section id="sec-skills" title="핵심 역량">
              <Area
                label="역량"
                hint="한 줄에 하나 · `그룹 | 주로 쓰는 것 | 함께 쓰는 것(선택)`"
                name="skills"
                rows={7}
                defaultValue={text.skills}
              />
            </Section>

            <Section id="sec-career" title="경력" hint="▶ 를 눌러 프로젝트를 펼칩니다">
              <CareerEditor initial={data.career} onChange={refreshAfterPaint} />
            </Section>

            <Section id="sec-etc" title="사이드 · 학력 · 하단">
              <Area label="사이드 프로젝트" hint="한 줄에 하나" name="side" rows={4} defaultValue={text.side} />
              <Area
                label="학력 · 교육"
                hint="한 줄에 하나 · `이름 | 기간 | 설명(선택)`"
                name="education"
                rows={4}
                defaultValue={text.education}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="문서 하단 왼쪽" name="footerLeft" required defaultValue={data.footer[0]} />
                <Field label="문서 하단 오른쪽" name="footerRight" required defaultValue={data.footer[1]} />
              </div>
            </Section>

            <p className="text-xs text-muted">
              강조 표기: <code>**결과**</code> 는 굵게(항목당 하나, 항목 옆 <b>B</b> 버튼),{" "}
              <code>`194 → 3ms`</code> 는 측정값 칩입니다. 기술 이름에는 둘 다 쓰지 않습니다.
            </p>

            <div className="sticky bottom-0 z-10 -mx-1 flex items-center gap-3 border-t border-line bg-page/95 px-1 py-3 backdrop-blur">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center rounded-md bg-lime px-5 text-sm font-medium text-[color:var(--lime-ink)] transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                {saving ? "저장 중…" : variant === "public" ? "공개용 저장" : "상세용 저장"}
              </button>
              <span className={`text-xs ${blocking ? "text-red-400" : warnings.length ? "text-amber-400" : "text-muted"}`}>
                {blocking
                  ? `고칠 것 ${blocking}건`
                  : warnings.length
                    ? `확인할 것 ${warnings.length}건 (저장은 됩니다)`
                    : "규칙 검사 통과"}
              </span>
              <Link href="/about/resume" target="_blank" className="link-underline ml-auto text-sm">
                실제 화면 열기 ↗
              </Link>
            </div>
          </form>
        </div>

        <aside className={`${pane === "edit" ? "hidden xl:block" : ""}`}>
          <div className="grid gap-4 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto">
            <div
              className={`rounded-lg border p-3 text-xs ${
                blocking ? "border-red-400/50" : warnings.length ? "border-amber-400/50" : "border-lime/40"
              }`}
              aria-live="polite"
            >
              <p className="font-semibold text-fg">
                {blocking
                  ? `저장 전에 고칠 것 ${blocking}건`
                  : warnings.length
                    ? `확인할 것 ${warnings.length}건 · 저장은 됩니다`
                    : "규칙 검사 통과 · 저장할 수 있습니다"}
              </p>
              {blocking + warnings.length > 0 && (
                <ul className="mt-2 space-y-1 leading-relaxed">
                  {problems.map((p, i) => (
                    <li key={`p${i}`} className="text-red-400">· {p}</li>
                  ))}
                  {(report?.errors ?? []).map((p, i) => (
                    <li key={`e${i}`} className="text-red-400">· {p}</li>
                  ))}
                  {warnings.map((w, i) => (
                    <li key={`w${i}`} className="text-amber-300/90">· {w}</li>
                  ))}
                </ul>
              )}
              {savedWarnings.length > 0 && blocking === 0 && warnings.length === 0 && (
                <p className="mt-2 text-muted">직전 저장 때 받은 경고는 지금 내용에서 모두 사라졌습니다.</p>
              )}
            </div>

            <div>
              <p className="eyebrow mb-2 flex items-center justify-between text-muted">
                <span>미리보기</span>
                {!parsed.ok && <span className="normal-case tracking-normal text-red-400">마지막으로 읽을 수 있던 내용</span>}
              </p>
              <ResumePreview data={view.lastGood} />
            </div>
          </div>
        </aside>
      </div>

      {saving && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-page/70 backdrop-blur-[1px]">
          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-lime" />
            저장 중…
          </div>
        </div>
      )}

      {node}
    </div>
  )
}
