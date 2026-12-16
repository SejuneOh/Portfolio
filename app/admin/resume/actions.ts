"use server"

import { revalidatePath } from "next/cache"

import { requireOwner, type ActionState } from "../../../lib/adminForm"
import { saveResume, type ResumeVariant } from "../../../lib/notionResume"
import { formToResume } from "../../../lib/resumeFormData"

/*
  이력서 저장 (#262 3단계).

  순서가 중요하다 — **인증 → 폼 파싱 → 스키마 검사 → 저장**. 검사를 저장 뒤로 미루면
  잘못된 값이 이미 Notion 에 들어간 뒤에 발견되고, 이력서는 한 칸에 통째로 들어가므로
  그것은 전체를 잃는 것과 같다. (검사는 saveResume 안에서 한 번 더 돈다 — 이 액션을
  거치지 않는 호출도 막기 위해서다.)
*/
export async function saveResumeAction(formData: FormData): Promise<ActionState> {
  const authError = await requireOwner()
  if (authError) return { ok: false, message: authError }

  const variantRaw = String(formData.get("variant") || "")
  if (variantRaw !== "public" && variantRaw !== "private") {
    return { ok: false, message: "어느 판(공개용·상세용)을 저장할지 알 수 없습니다." }
  }
  const variant: ResumeVariant = variantRaw

  const parsed = formToResume(formData)
  if (!parsed.ok) {
    return { ok: false, message: `입력을 읽을 수 없습니다 — ${parsed.problems.join(" / ")}` }
  }
  const data = parsed.data

  let warnings: string[] = []
  try {
    // 규칙을 어기면 saveResume 이 던진다. 경고는 막지 않고 돌려준다 (#262 4단계).
    warnings = (await saveResume(data, variant)).warnings
  } catch (e) {
    return { ok: false, message: (e as Error).message }
  }

  // 이력서와 /about 이 같은 출처를 읽는다. 둘 다 새로 굽는다 —
  // /about 이 getResume() 을 부르지 않으면 이 호출은 아무 일도 하지 않는다(#266 에서 겪음).
  revalidatePath("/about/resume")
  revalidatePath("/about")
  revalidatePath("/admin/resume")
  return {
    ok: true,
    message: warnings.length
      ? `${variant === "public" ? "공개용" : "상세용"} 이력서가 저장되었습니다. 확인할 것이 ${warnings.length}건 있습니다.`
      : `${variant === "public" ? "공개용" : "상세용"} 이력서가 저장되었습니다.`,
    warnings,
  }
}
