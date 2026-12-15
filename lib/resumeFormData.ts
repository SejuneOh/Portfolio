/*
  관리 화면 폼 값 → ResumeData.

  저장 액션(app/admin/resume/actions.ts)과 편집 화면의 실시간 미리보기가 같은 함수를 쓴다.
  둘이 따로 읽으면 미리보기에서 본 모습과 저장된 모습이 어긋난다.
*/

import type { ResumeData, ResumeMetric } from "./resumeData"
import { decodeResume } from "./resumeText"

export type ResumeFormResult = { ok: true; data: ResumeData } | { ok: false; problems: string[] }

export function formToResume(formData: FormData): ResumeFormResult {
  const s = (k: string) => String(formData.get(k) || "").trim()

  // 지표 띠는 3개 고정이라 개별 칸으로 받는다 (lib/resumeText.ts 머리 주석).
  const metrics: ResumeMetric[] = [0, 1, 2].map((i) => {
    const label = s(`metric${i}Label`)
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
    return {
      ...(s(`metric${i}From`) ? { from: s(`metric${i}From`) } : {}),
      ...(formData.get(`metric${i}Arrow`) === "on" ? { arrow: true } : {}),
      value: s(`metric${i}Value`),
      ...(s(`metric${i}After`) ? { after: s(`metric${i}After`) } : {}),
      ...(formData.get(`metric${i}AfterSmall`) === "on" ? { afterSmall: true } : {}),
      label,
    }
  })

  const decoded = decodeResume({
    contacts: String(formData.get("contacts") || ""),
    skills: String(formData.get("skills") || ""),
    career: String(formData.get("career") || ""),
    side: String(formData.get("side") || ""),
    education: String(formData.get("education") || ""),
  })
  if (!decoded.ok) return { ok: false, problems: decoded.problems }

  return {
    ok: true,
    data: {
      header: {
        eyebrow: s("eyebrow"),
        name: s("name"),
        nameSub: s("nameSub"),
        tagline: s("tagline"),
        contacts: decoded.parts.contacts,
      },
      metrics,
      skills: decoded.parts.skills,
      career: decoded.parts.career,
      side: decoded.parts.side,
      education: decoded.parts.education,
      footer: [s("footerLeft"), s("footerRight")],
    },
  }
}
