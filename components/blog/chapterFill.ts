/*
  장 진행 막대(ChapterBar)의 칸별 채움 계산. DOM 을 읽지 않는 순수 함수라 따로 검증할 수 있다.

  읽는 선 = 화면 위에서 offset 만큼 내려온 위치(scrollY + offset).
  다만 스크롤은 scrollHeight − viewport 까지만 가므로, 글 끝(endTop)이 그 선이 닿을 수 있는 곳보다
  아래 있으면(짧은 글, 짧은 마지막 장) 맨 아래까지 내려도 마지막 장들이 덜 찬다.
  그래서 모자란 거리를 마지막 한 화면 높이만큼의 스크롤 구간에 선형으로 나눠 더한다 —
  그 구간 전에는 예전과 같고, 맨 아래에서는 읽는 선이 정확히 endTop 에 닿아 모든 칸이 1 이 된다.
  스크롤할 거리가 아예 없으면 글 전체가 한 화면에 보이는 것이므로 다 읽은 것으로 본다.
*/
export interface ChapterFillInput {
  scrollY: number
  viewport: number // window.innerHeight
  scrollHeight: number // 문서 전체 높이
  offset: number
  tops: number[] // 장 시작 위치(문서 기준)
  endTop: number // 마지막 장의 끝(문서 기준)
}

export function readingLine({ scrollY, viewport, scrollHeight, offset, endTop }: Omit<ChapterFillInput, "tops">): number {
  const maxScroll = Math.max(0, scrollHeight - viewport)
  if (maxScroll === 0) return endTop
  const y = scrollY + offset
  const deficit = endTop - (maxScroll + offset)
  if (deficit <= 0) return y
  const span = Math.min(viewport, maxScroll)
  const t = Math.min(1, Math.max(0, (scrollY - (maxScroll - span)) / span))
  return y + deficit * t
}

export function chapterFill(input: ChapterFillInput): number[] {
  const y = readingLine(input)
  const { tops, endTop } = input
  return tops.map((top, i) => {
    const next = i + 1 < tops.length ? tops[i + 1] : endTop
    const len = Math.max(1, next - top)
    return Math.min(1, Math.max(0, (y - top) / len))
  })
}
