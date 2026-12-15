"use client"

import { useEffect, useRef, useState } from "react"
import ResumeDoc from "../resumeDoc"
import type { ResumeData } from "../../lib/resumeData"

/*
  /about/resume 와 같은 컴포넌트를 그대로 그린다. 종이 폭(940px + 좌우 24px)으로 그린 뒤
  칸 너비에 맞춰 zoom 으로 줄인다 — 이력서의 화면 크기 규칙은 창 폭 기준이라, 좁은 칸에
  그냥 넣으면 실제 화면과 다른 줄바꿈이 나온다.
*/
const PAPER = 988

export default function ResumePreview({ data }: { data: ResumeData }) {
  const box = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(0.6)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / PAPER)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <div ref={box} className="resume-preview overflow-hidden rounded-lg border border-line">
      <div style={{ width: PAPER, zoom }}>
        <ResumeDoc data={data} />
      </div>
      <style>{`
        .resume-preview .resume-page { min-height: 0; }
        .resume-preview .backlink,
        .resume-preview .dl { display: none !important; }
      `}</style>
    </div>
  )
}
