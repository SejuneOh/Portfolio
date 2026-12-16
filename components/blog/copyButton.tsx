"use client"

import { useState } from "react"

/*
  코드블록 복사 버튼. 하이라이트는 서버(CodeBlock)에서 처리하고 복사만 클라이언트로 분리.

  복사 로직과 1.5초 라벨 토글은 그대로다. 배치만 바뀌었다 — 예전에는 블록 위에
  절대 위치로 떠 있고 hover 해야 보였는데, 새 규격에서 코드블록에 헤더가 생겨
  그 안에 항상 보이는 아웃라인 버튼으로 들어간다.
*/
export default function CopyButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label="코드 복사"
      /*
        코드 판은 라이트·다크 모두 어두운 색이라(#286) 판 위 색을 직접 쓴다.
        테두리 #4a5158 은 판(#16191c) 대비 3.0:1 로 WCAG 1.4.11(3:1)을 채운다 — 배경이 없어
        테두리가 '누를 수 있다'의 유일한 단서다 (#229).
      */
      className="min-h-9 shrink-0 rounded-[6px] border border-[#4a5158] px-3 font-[family-name:var(--font-jbmono)] text-[12px] text-[#d5dadf] transition-colors hover:bg-[#22262a]"
    >
      {copied ? "복사됨 ✓" : "복사"}
    </button>
  )
}
