/*
  공개 이력서에 들어가면 안 되는 것을 찾는다 (#284).

  공개 이력서는 검색엔진에 색인된다. 재직 중인 회사의 내부 정보가 들어가면 지울 수 없게 남는다.
  상세 이력서(만료 링크로만 여는 판)에는 이 검사를 하지 않는다.

  고정 규칙은 회사와 무관한 모양만 본다. 회사마다 다른 이름(내부 서비스명 등)은 공개 저장소에
  적지 않고 환경변수 RESUME_BLOCKLIST(쉼표 구분)로 받는다. 금지어 목록 자체가 공개되면 안 되기
  때문이다.
*/

import type { ResumeData } from "./resumeData"

const PATTERNS: { label: string; re: RegExp }[] = [
  { label: "사내 이슈 번호", re: /#\d{3,}/g },
  { label: "PR 개수", re: /\d[\d,]*\s?PRs?\b/gi },
  // CloudCompany.ServiceName 처럼 대문자가 섞인 이름 둘을 점으로 이은 것. ASP.NET, Next.js 는 걸리지 않는다.
  { label: "내부 네임스페이스", re: /\b[A-Z][a-z]+[A-Z][A-Za-z]*\.[A-Z][a-z]+[A-Za-z]*\b/g },
  // EhrApi 같은 붙여 쓴 서비스 이름. "Graph API" 처럼 띄어 쓴 일반 명칭은 걸리지 않는다.
  { label: "내부 서비스 이름", re: /\b[A-Z][a-z]+Api\b/g },
  { label: "이메일 주소", re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g },
]

export function blocklistFromEnv(raw = process.env.RESUME_BLOCKLIST ?? ""): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 검사할 글을 위치 이름과 함께 모은다. */
function texts(d: ResumeData): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [
    { where: "머리말", text: [d.header.eyebrow, d.header.name, d.header.nameSub, d.header.tagline].join(" ") },
    ...d.header.contacts.map((c, i) => ({ where: `연락처 ${i + 1}`, text: `${c.text} ${c.href ?? ""}` })),
    ...d.metrics.map((m, i) => ({
      where: `지표 ${i + 1}`,
      text: [m.from, m.value, m.after, ...m.label].filter(Boolean).join(" "),
    })),
    ...d.skills.map((s) => ({ where: `역량 ${s.group}`, text: [s.group, s.primary, s.also].join(" ") })),
    ...d.side.map((s, i) => ({ where: `사이드 ${i + 1}`, text: s })),
    ...d.education.map((e, i) => ({ where: `학력 ${i + 1}`, text: [e.name, e.meta, e.desc].join(" ") })),
    { where: "문서 하단", text: d.footer.join(" ") },
  ]
  d.career.forEach((e, i) => {
    if (e.kind === "job") out.push({ where: `경력 ${i + 1}`, text: [e.org, e.when, e.role].join(" ") })
    else {
      out.push({ where: `경력 ${i + 1} ${e.name}`, text: [e.name, e.when, e.desc].join(" ") })
      e.bullets.forEach((b, k) => out.push({ where: `경력 ${i + 1} ${e.name} ${k + 1}번째 항목`, text: b.text }))
    }
  })
  return out
}

/** 공개 이력서에서 걸린 것. 비어 있으면 통과. */
export function findSensitive(d: ResumeData, blocklist: string[] = blocklistFromEnv()): string[] {
  const found: string[] = []
  for (const { where, text } of texts(d)) {
    for (const { label, re } of PATTERNS) {
      for (const m of text.matchAll(re)) found.push(`${where}: ${label} "${m[0]}"`)
    }
    const lower = text.toLowerCase()
    for (const term of blocklist) {
      if (lower.includes(term.toLowerCase())) found.push(`${where}: 공개 금지어 "${term}"`)
    }
  }
  return [...new Set(found)]
}
