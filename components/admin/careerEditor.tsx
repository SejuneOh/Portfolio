"use client"

import { useRef, useState } from "react"
import { countBold, stripInline } from "../../lib/inlineTokens"
import type { ResumeBullet, ResumeCareerEntry } from "../../lib/resumeData"
import { encodeCareer } from "../../lib/resumeText"
import { fieldCls, labelCls } from "./formFields"

/*
  경력 편집기. 회사(job)와 그 아래 프로젝트(project)는 데이터에서 평평한 배열이다 —
  프로젝트는 바로 앞 회사에 속한다. 화면은 그 규칙대로 묶어 보여 주고, 저장은 예전과 같은
  글상자 형식(encodeCareer)을 숨은 입력 `career` 로 보낸다. 그래서 저장 액션은 바뀌지 않는다.
*/

type Project = Extract<ResumeCareerEntry, { kind: "project" }>
type Job = Extract<ResumeCareerEntry, { kind: "job" }>
type Item = { key: number; entry: ResumeCareerEntry }

const MAX_BULLET_CHARS = 200

const small =
  "inline-flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs text-muted transition-colors hover:bg-surface-hover hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
const inputCls = fieldCls.replace("mt-1 ", "").replace("w-full ", "")

let seq = 0
const nextKey = () => ++seq

function Mover({
  onUp,
  onDown,
  onRemove,
  upDisabled,
  downDisabled,
  what,
}: {
  onUp: () => void
  onDown: () => void
  onRemove: () => void
  upDisabled: boolean
  downDisabled: boolean
  what: string
}) {
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={small} onClick={onUp} disabled={upDisabled} aria-label={`${what} 위로`} title="위로">
        ↑
      </button>
      <button type="button" className={small} onClick={onDown} disabled={downDisabled} aria-label={`${what} 아래로`} title="아래로">
        ↓
      </button>
      <button
        type="button"
        className={`${small} hover:!bg-red-500/10 hover:!text-red-400`}
        onClick={onRemove}
        aria-label={`${what} 삭제`}
        title="삭제"
      >
        ✕
      </button>
    </div>
  )
}

function BulletRow({
  bullet,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  bullet: ResumeBullet
  index: number
  count: number
  onChange: (b: ResumeBullet) => void
  onMove: (delta: number) => void
  onRemove: () => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const bold = countBold(bullet.text)
  const len = stripInline(bullet.text).length

  function wrapBold() {
    const el = ref.current
    if (!el) return
    const start = el.selectionStart ?? el.value.length
    const end = el.selectionEnd ?? el.value.length
    const picked = el.value.slice(start, end) || "결과"
    const text = `${el.value.slice(0, start)}**${picked}**${el.value.slice(end)}`
    onChange({ ...bullet, text })
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + 2, start + 2 + picked.length)
    })
  }

  return (
    <li className="grid gap-1">
      <div className="flex items-start gap-2">
        <input
          value={bullet.year ?? ""}
          onChange={(e) => onChange({ ...bullet, year: e.target.value || undefined })}
          placeholder="연도"
          aria-label="연도"
          inputMode="numeric"
          className={`${inputCls} w-[72px] shrink-0 text-center font-mono`}
        />
        <textarea
          ref={ref}
          rows={2}
          value={bullet.text}
          onChange={(e) => onChange({ ...bullet, text: e.target.value.replace(/\n/g, " ") })}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="무엇을 해서 **어떤 결과**가 났다"
          aria-label="항목 내용"
          className={`${inputCls} min-h-[38px] min-w-0 flex-1 resize-none leading-relaxed [field-sizing:content] ${bold > 1 ? "border-red-400/70" : ""}`}
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={wrapBold}
          className={`${small} border border-control font-bold`}
          title="선택한 글자를 굵게 (항목당 하나)"
          aria-label="선택한 글자를 굵게"
        >
          B
        </button>
        <Mover
          what="항목"
          onUp={() => onMove(-1)}
          onDown={() => onMove(1)}
          onRemove={onRemove}
          upDisabled={index === 0}
          downDisabled={index === count - 1}
        />
      </div>
      <p className="flex gap-3 pl-[80px] font-mono text-[11px] text-muted">
        <span className={len > MAX_BULLET_CHARS ? "text-amber-400" : ""}>
          {len}/{MAX_BULLET_CHARS}자
        </span>
        <span className={bold > 1 ? "text-red-400" : bold === 1 ? "text-lime" : ""}>
          {bold > 1 ? `굵게 ${bold}개 · 하나만` : bold === 1 ? "굵게 1개" : "굵게 없음"}
        </span>
      </p>
    </li>
  )
}

function ProjectCard({
  project,
  onChange,
  mover,
}: {
  project: Project
  onChange: (p: Project) => void
  mover: React.ReactNode
}) {
  const [open, setOpen] = useState(project.bullets.length === 0 || !project.name)
  const set = (patch: Partial<Project>) => onChange({ ...project, ...patch })
  const bullets = project.bullets

  function moveBullet(i: number, delta: number) {
    const j = i + delta
    if (j < 0 || j >= bullets.length) return
    const next = [...bullets]
    ;[next[i], next[j]] = [next[j], next[i]]
    set({ bullets: next })
  }

  return (
    <div className="rounded-lg border border-line bg-surface">
      <div className="flex items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className={`font-mono text-xs text-muted transition-transform ${open ? "rotate-90" : ""}`}>▶</span>
          {project.star && <span className="text-lime" title="별표 프로젝트">◆</span>}
          <span className="truncate text-sm font-semibold text-fg">{project.name || "이름 없는 프로젝트"}</span>
          <span className="shrink-0 font-mono text-xs text-muted">
            {project.when ? `${project.when} · ` : ""}항목 {bullets.length}
          </span>
        </button>
        {mover}
      </div>

      {open && (
        <div className="grid gap-3 border-t border-line px-3 pb-4 pt-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
            <label className="block">
              <span className={labelCls}>프로젝트 이름</span>
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => set({ star: !project.star })}
                  aria-pressed={!!project.star}
                  title="별표 프로젝트(◆) 표시"
                  className={`h-[38px] w-10 shrink-0 rounded-md border text-sm ${
                    project.star ? "border-lime/60 text-lime" : "border-control text-muted"
                  }`}
                >
                  ◆
                </button>
                <input value={project.name} onChange={(e) => set({ name: e.target.value })} className={`${inputCls} w-full`} />
              </div>
            </label>
            <label className="block">
              <span className={labelCls}>기간</span>
              <input
                value={project.when ?? ""}
                onChange={(e) => set({ when: e.target.value || undefined })}
                placeholder="· 2024~현재"
                className={fieldCls}
              />
            </label>
          </div>
          <label className="block">
            <span className={labelCls}>설명 한 줄</span>
            <input
              value={project.desc ?? ""}
              onChange={(e) => set({ desc: e.target.value || undefined })}
              className={fieldCls}
            />
          </label>

          <div>
            <span className={labelCls}>항목</span>
            <ul className="mt-2 grid gap-3">
              {bullets.map((b, i) => (
                <BulletRow
                  key={i}
                  bullet={b}
                  index={i}
                  count={bullets.length}
                  onChange={(nb) => set({ bullets: bullets.map((x, k) => (k === i ? nb : x)) })}
                  onMove={(d) => moveBullet(i, d)}
                  onRemove={() => set({ bullets: bullets.filter((_, k) => k !== i) })}
                />
              ))}
            </ul>
            <button
              type="button"
              onClick={() => set({ bullets: [...bullets, { year: String(new Date().getFullYear()), text: "" }] })}
              className="mt-3 inline-flex h-8 items-center rounded-md border border-dashed border-control px-3 text-xs text-muted hover:border-lime/60 hover:text-fg"
            >
              + 항목 추가
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function JobHeader({ job, onChange, mover }: { job: Job; onChange: (j: Job) => void; mover: React.ReactNode }) {
  const set = (patch: Partial<Job>) => onChange({ ...job, ...patch })
  return (
    <div className="rounded-lg border border-line bg-page p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="eyebrow text-muted">회사</span>
        {mover}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className={labelCls}>회사 이름</span>
          <input value={job.org} onChange={(e) => set({ org: e.target.value })} className={fieldCls} />
        </label>
        <label className="block">
          <span className={labelCls}>기간</span>
          <input
            value={job.when ?? ""}
            onChange={(e) => set({ when: e.target.value || undefined })}
            placeholder="2023.02 – 재직중"
            className={fieldCls}
          />
        </label>
        <label className="block">
          <span className={labelCls}>역할</span>
          <input value={job.role ?? ""} onChange={(e) => set({ role: e.target.value || undefined })} className={fieldCls} />
        </label>
      </div>
    </div>
  )
}

export default function CareerEditor({
  initial,
  onChange,
}: {
  initial: ResumeCareerEntry[]
  onChange?: (career: ResumeCareerEntry[]) => void
}) {
  const [items, setItems] = useState<Item[]>(() => initial.map((entry) => ({ key: nextKey(), entry })))

  function commit(next: Item[]) {
    setItems(next)
    onChange?.(next.map((i) => i.entry))
  }
  const update = (key: number, entry: ResumeCareerEntry) =>
    commit(items.map((i) => (i.key === key ? { ...i, entry } : i)))
  const move = (idx: number, delta: number) => {
    const j = idx + delta
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    commit(next)
  }
  const remove = (idx: number) => {
    const e = items[idx].entry
    const name = e.kind === "job" ? e.org : e.name
    if (!confirm(`“${name || "이름 없음"}” ${e.kind === "job" ? "회사 줄" : "프로젝트"}을(를) 지울까요? 저장하기 전에는 되돌릴 수 있습니다(새로고침).`))
      return
    commit(items.filter((_, i) => i !== idx))
  }
  // 이 회사 묶음의 마지막 프로젝트 뒤에 넣는다.
  const addProject = (jobIdx: number) => {
    let at = jobIdx + 1
    while (at < items.length && items[at].entry.kind === "project") at++
    const blank: Project = { kind: "project", name: "", bullets: [] }
    commit([...items.slice(0, at), { key: nextKey(), entry: blank }, ...items.slice(at)])
  }
  const addJob = () =>
    commit([...items, { key: nextKey(), entry: { kind: "job", org: "" } }])

  const isLastOfGroup = (idx: number) => idx === items.length - 1 || items[idx + 1].entry.kind === "job"

  return (
    <div className="grid gap-3">
      <input type="hidden" name="career" value={encodeCareer(items.map((i) => i.entry))} />
      {items.map((item, idx) => {
        const mover = (
          <Mover
            what={item.entry.kind === "job" ? "회사" : "프로젝트"}
            onUp={() => move(idx, -1)}
            onDown={() => move(idx, 1)}
            onRemove={() => remove(idx)}
            upDisabled={idx === 0}
            downDisabled={idx === items.length - 1}
          />
        )
        const ownerJob = item.entry.kind === "job" ? idx : items.slice(0, idx).map((x) => x.entry.kind).lastIndexOf("job")
        return (
          <div key={item.key} className={item.entry.kind === "project" ? "ml-4 border-l-2 border-line pl-4" : idx > 0 ? "mt-4" : ""}>
            {item.entry.kind === "job" ? (
              <JobHeader job={item.entry} onChange={(j) => update(item.key, j)} mover={mover} />
            ) : (
              <ProjectCard project={item.entry} onChange={(p) => update(item.key, p)} mover={mover} />
            )}
            {isLastOfGroup(idx) && ownerJob >= 0 && (
              <button
                type="button"
                onClick={() => addProject(ownerJob)}
                className={`mt-3 inline-flex h-8 items-center rounded-md border border-dashed border-control px-3 text-xs text-muted hover:border-lime/60 hover:text-fg ${
                  item.entry.kind === "job" ? "ml-8" : ""
                }`}
              >
                + 이 회사에 프로젝트 추가
              </button>
            )}
          </div>
        )
      })}
      <button
        type="button"
        onClick={addJob}
        className="mt-2 inline-flex h-9 w-fit items-center rounded-md border border-control px-3.5 text-sm text-fg hover:bg-surface-hover"
      >
        + 회사 추가
      </button>
    </div>
  )
}
