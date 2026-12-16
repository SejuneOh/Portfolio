import type { Block } from "../lib/posts"
import CodeBlock from "./blog/codeBlock"
import { renderInline } from "./blog/inlineMarkdown"

/*
  본문 블록 렌더러 — 글 상세와 케이스 상세가 공유한다.

  variant 로 두 결을 나눈다 (#286).
    post  글 상세. 본문 18px(모바일 17px) · 행간 1.75 · 폭은 부르는 쪽이 680px 로 잡는다.
          소제목은 Hahmlet 이고 앞에 옅은 `##` 를 단다 — 장 번호 숫자 대신 쓰는 표시다.
          데스크톱에서는 `##` 를 본문 왼쪽 바깥에 걸어 제목 글자가 본문 첫 글자와 줄이 맞는다.
          그 자리는 글 페이지가 왼쪽 여백(md:pl-16)으로 비워 둔다.
    case  케이스 상세. 크기·행간을 예전대로 둔다(15.5px / 1.85) — 케이스 칼럼이 이 크기에 맞춰져 있다.

  헤딩 id(h-{index})는 글 페이지의 장 진행 막대가 쓴다. 요소는 h2 를 유지한다 —
  페이지 H1 아래에서 h3 로 내리면 헤딩 순서가 끊긴다.

  **모든 블록에 break-words 를 준다.** Notion 본문은 자유 문자열이라 공백 없는 긴 토큰이 들어온다.
  CSS 기본값(overflow-wrap: normal)이면 상자를 넘겨서라도 한 줄로 그려 문서가 가로로 넘친다
  (320px 에서 +75px 확인, #214). word-break: break-all 은 한글을 아무 곳이나 끊어 쓰지 않는다.
*/
type Variant = "post" | "case"

const TEXT: Record<Variant, string> = {
  post: "text-[17px] leading-[1.75] md:text-[18px]",
  case: "text-[15.5px] leading-[1.85]",
}

function BlockView({ block, index, variant }: { block: Block; index: number; variant: Variant }) {
  if (block.h)
    return variant === "post" ? (
      <h2
        id={`h-${index}`}
        className="relative mt-12 mb-4 scroll-mt-28 break-words font-title text-[22px] font-semibold leading-[1.35] tracking-[-0.02em] text-ink md:text-[27px]"
      >
        <span
          aria-hidden
          className="mr-2 font-[family-name:var(--font-jbmono)] font-semibold text-[color:var(--hash)] md:absolute md:-left-12 md:mr-0"
        >
          ##
        </span>
        {renderInline(block.h)}
      </h2>
    ) : (
      <h2
        id={`h-${index}`}
        className="mt-10 mb-3 scroll-mt-24 break-words text-[26px] font-bold leading-[1.3] tracking-[-0.02em] text-ink"
      >
        {renderInline(block.h)}
      </h2>
    )
  if (block.p)
    return (
      <p className={`mt-5 break-words text-[color:var(--text-body)] ${TEXT[variant]}`}>
        {renderInline(block.p)}
      </p>
    )
  if (block.code) return <CodeBlock code={block.code} lang={block.lang} />
  if (block.ul)
    return (
      <ul className="mt-5 space-y-2">
        {block.ul.map((li, i) => (
          // 불릿은 강조색 7px 사각형
          <li
            key={i}
            className={`relative break-words pl-5 text-[color:var(--text-body)] before:absolute before:left-0 before:top-[0.72em] before:h-[7px] before:w-[7px] before:rounded-[2px] before:bg-lime ${TEXT[variant]}`}
          >
            {renderInline(li)}
          </li>
        ))}
      </ul>
    )
  return null
}

export default function PostBody({ blocks, variant = "case" }: { blocks: Block[]; variant?: Variant }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} index={i} variant={variant} />
      ))}
    </>
  )
}
