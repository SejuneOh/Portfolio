import { codeToHtml } from "shiki"
import { notionToShiki } from "../../lib/codeLang"
import CopyButton from "./copyButton"

/*
  코드 블록 (#286). 세 갈래로 그린다.

    일반   Shiki 하이라이트 + 줄 번호 + 언어 이름 + 복사
    diff   줄마다 +/− 기호와 옅은 초록·빨강 바탕. 색만으로 구분하지 않게 기호를 함께 둔다
    터미널 bash·shellscript — "terminal" 머리표, 줄 번호 없음(명령에 줄 번호는 읽기를 방해한다)

  판은 라이트·다크 모두 어두운 색(--code-bg, #16191c)이다. Shiki 테마를 vitesse-dark 하나로
  유지하고 토큰색 대비를 한 번만 검사하기 위해서다 — scripts/test-shiki-contrast.mjs 의 BG 가
  같은 값을 쓴다. 판 색을 바꾸면 그쪽도 같이 바꿔야 한다.
*/

const TERMINAL = new Set(["bash", "shellscript"])

/*
  vitesse-dark 의 판 색(#121212)을 우리 코드 판 색으로 바꾸고, 판 대비 AA(4.5:1)에 못 미치는
  토큰색을 치환한다. 테마를 정본으로 센다 — 렌더된 글만 훑어 세면 표본에 없는 스코프를 놓친다
  (#224 가 그렇게 3개만 고쳤고 승격 뒤 프로덕션에서 네 번째가 잡혔다, #246).
  scripts/test-shiki-contrast.mjs 가 이 표를 소스에서 읽어 테마의 토큰색 전부를 잰다.

  색상(hue)과 채도는 바꾸지 않는다. 알파를 먼저 올리고, 알파 1.0 으로도 모자란 것만 명도를 올렸다.
*/
const colorReplacements = {
  "#121212": "var(--code-bg)",
  "#24292e": "#76869a",
  "#2f363d": "#768698",
  "#c98a7d77": "#c98a7dd6",
  "#b8a96577": "#b8a965c4",
  "#666666": "#858585",
  "#758575dd": "#7f917f",
  "#6872ab": "#7680b6",
}

export default async function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const shikiLang = notionToShiki(lang)
  // 끝 줄바꿈은 빈 줄 번호를 하나 더 만든다
  const text = code.replace(/\n+$/, "")

  if (shikiLang === "diff") return <DiffBlock code={text} />

  const terminal = TERMINAL.has(shikiLang)
  let html: string
  try {
    html = await codeToHtml(text, { lang: shikiLang, theme: "vitesse-dark", colorReplacements })
  } catch {
    // 지원하지 않는 언어 등 → 무채색 text 로 폴백
    html = await codeToHtml(text, { lang: "text", theme: "vitesse-dark", colorReplacements })
  }

  const label = terminal ? "terminal" : shikiLang === "text" ? "" : shikiLang

  return (
    <Panel label={label} code={text}>
      <div
        className={`[&_pre]:px-[18px] [&_pre]:py-[18px] [&_pre]:text-[14px] [&_pre]:leading-[1.7] ${
          terminal ? "" : "code-ln"
        }`}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </Panel>
  )
}

/*
  diff 는 Shiki 를 거치지 않고 줄 단위로 그린다. 줄의 첫 글자(+ / -)로 추가·삭제를 가른다.
  `+++`·`---` 파일 머리와 `@@` 구간 머리는 추가·삭제가 아니라 머리 줄로 본다.
  화면 낭독기에는 기호 대신 "추가"·"삭제" 를 읽힌다.
*/
function DiffBlock({ code }: { code: string }) {
  const lines = code.split("\n").map((line) => {
    if (/^(\+\+\+|---|@@)/.test(line)) return { kind: "meta" as const, sign: "", body: line }
    if (line.startsWith("+")) return { kind: "add" as const, sign: "+", body: line.slice(1) }
    if (line.startsWith("-")) return { kind: "del" as const, sign: "−", body: line.slice(1) }
    return { kind: "ctx" as const, sign: "", body: line.startsWith(" ") ? line.slice(1) : line }
  })

  return (
    <Panel label="diff" code={code}>
      <pre className="overflow-x-auto py-3 font-[family-name:var(--font-jbmono)] text-[14px] leading-[1.7] text-[#d5dadf]">
        <code>
          {lines.map((l, i) => (
            <span
              key={i}
              className={`flex px-[18px] ${
                l.kind === "add" ? "bg-[#173323]" : l.kind === "del" ? "bg-[#3d1f21]" : ""
              } ${l.kind === "meta" ? "text-[#98a1aa]" : ""}`}
            >
              <span
                aria-hidden
                className={`w-6 shrink-0 select-none ${
                  l.kind === "add" ? "text-[#7ee2a0]" : l.kind === "del" ? "text-[#ff9c94]" : ""
                }`}
              >
                {l.sign}
              </span>
              {l.kind === "add" && <span className="sr-only">추가: </span>}
              {l.kind === "del" && <span className="sr-only">삭제: </span>}
              <span className="whitespace-pre">{l.body || " "}</span>
            </span>
          ))}
        </code>
      </pre>
    </Panel>
  )
}

function Panel({ label, code, children }: { label: string; code: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 overflow-hidden rounded-[10px] border border-line bg-[color:var(--code-bg)]">
      <div className="flex items-center justify-between gap-3 border-b border-[#2a2f34] py-1.5 pl-4 pr-2">
        <span className="font-[family-name:var(--font-jbmono)] text-[12px] text-[#98a1aa]">{label}</span>
        <CopyButton code={code} />
      </div>
      {children}
    </div>
  )
}
