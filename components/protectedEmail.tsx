"use client"

import { useState } from "react"

/*
  이메일을 페이지 HTML 에 넣지 않는다 (#284). 주소를 긁어 가는 봇은 HTML 과 mailto 링크를
  읽는다. 사람이 누를 때만 주소를 조합해 보여 준다. 주소를 한 문자열로 두지 않는 것도 같은 이유다.
*/
const PARTS = ["etry0715", "gmail.com"]

export default function ProtectedEmail({ className = "" }: { className?: string }) {
  const [shown, setShown] = useState(false)
  if (!shown)
    return (
      <button type="button" onClick={() => setShown(true)} className={`${className} underline decoration-dotted underline-offset-4`}>
        이메일 보기
      </button>
    )
  const addr = PARTS.join("@")
  return (
    <a href={`mailto:${addr}`} className={className}>
      {addr}
    </a>
  )
}
