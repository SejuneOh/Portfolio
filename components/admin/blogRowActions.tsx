"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { deleteBlogPost, togglePublish } from "../../app/admin/blog/actions"
import { useToast } from "./toast"

export default function BlogRowActions({
  id,
  title,
  published,
}: {
  id: string
  title: string
  published: boolean
}) {
  const router = useRouter()
  const { show, node } = useToast()
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<void>, successMsg: string) {
    if (busy) return
    setBusy(true)
    try {
      await fn()
      show("success", successMsg)
      router.refresh()
    } catch {
      show("error", "처리에 실패했습니다. 잠시 후 다시 시도해주세요.")
    }
    setBusy(false)
  }

  const base =
    "inline-flex h-9 items-center rounded-md px-3.5 text-sm font-medium transition-colors disabled:opacity-50"

  return (
    <div className="flex flex-wrap items-center gap-2 md:justify-end">
      {published ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => togglePublish(id, false), "비공개로 전환했습니다.")}
          className={`${base} border border-control text-muted hover:border-muted hover:text-fg`}
        >
          비공개로
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => togglePublish(id, true), "발행했습니다.")}
          className={`${base} bg-lime text-[color:var(--lime-ink)] hover:bg-accent-hover`}
        >
          발행하기
        </button>
      )}
      <Link
        href={`/admin/blog/${id}/edit`}
        className={`${base} border border-control text-fg hover:bg-surface-hover`}
      >
        수정
      </Link>
      <button
        type="button"
        disabled={busy}
        aria-label={`“${title}” 삭제`}
        onClick={() => {
          if (confirm(`“${title}”을(를) 삭제(아카이브)할까요? Notion 휴지통에서 복구할 수 있습니다.`)) {
            run(() => deleteBlogPost(id), "삭제(아카이브)했습니다.")
          }
        }}
        className={`${base} text-muted hover:bg-red-500/10 hover:text-red-400`}
      >
        삭제
      </button>
      {node}
    </div>
  )
}
