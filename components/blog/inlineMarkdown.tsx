import React from "react"

import { tokenizeInline, type InlineToken } from "../../lib/inlineTokens"

// 본문 텍스트의 인라인 마크다운을 React 노드로 변환한다.
// 지원: 인라인 코드 `code`, 볼드 **bold**, 링크 [text](url).
// (블록 레벨 — 헤딩/코드펜스/목록 — 은 상위 Block 렌더러가 처리)
//
// 표기를 쪼개는 일은 lib/inlineTokens.ts 가 한다 (#262). 이력서가 같은 문법을 쓰지만
// styled-jsx 로 그려서 클래스가 다르기 때문이다 — 스캔은 공유하고 아래 매핑만 이 파일 것이다.
// 여기서 그리는 결과는 갈라내기 전과 같다.

function renderToken(token: InlineToken, key: number): React.ReactNode {
  /*
    인라인 코드. 옅은 바탕(--surface)과 고정폭으로 본문과 구분한다 (#286).
    예전에는 bg-page(지면과 같은 색)라 상자가 보이지 않았고 모노 서체만으로 구분됐다.
  */
  if (token.kind === "code")
    return (
      <code
        key={key}
        className="rounded-[4px] bg-surface px-[5px] py-px font-[family-name:var(--font-jbmono)] text-[0.86em] text-ink [overflow-wrap:anywhere]"
      >
        {token.text}
      </code>
    )
  if (token.kind === "bold")
    return (
      <strong key={key} className="font-semibold text-ink">
        {token.text}
      </strong>
    )
  if (token.kind === "text") return token.text
  // 링크는 강조색 글자와 밑줄로 구분한다(link-underline 유틸).
  const href = token.href ?? ""
  const external = /^https?:\/\//.test(href)
  return (
    <a
      key={key}
      href={href}
      className="link-underline"
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {token.text}
    </a>
  )
}

export function renderInline(text: string): React.ReactNode {
  return tokenizeInline(text).map((token, i) => renderToken(token, i))
}
