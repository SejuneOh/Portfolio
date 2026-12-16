// 사이트 전역 상수 (SEO·메타데이터·구조화 데이터 공용).
// 커스텀 도메인 사용 시 NEXT_PUBLIC_SITE_URL 로 덮어쓴다.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://portfolio-iota-eight-99.vercel.app"
).replace(/\/$/, "")

/*
  블로그·공통 영역은 실명 대신 "June" 으로 표기한다 (#286). 이력서(/about/resume)와
  소개(/about)는 지원용이라 실명을 그대로 쓰며, 그쪽은 lib/resumeData.ts 가 출처다.
*/
export const SITE_NAME = "june/notes"
export const SITE_TITLE = "june/notes — 백엔드 개발 노트"
export const SITE_DESCRIPTION =
  "실무에서 부딪힌 문제를 수치와 코드로 기록하는 C#/.NET 백엔드 개발자 June 의 노트"

// schema.org Person / 소셜 링크
export const AUTHOR = {
  name: "June",
  jobTitle: "Backend Engineer",
  sameAs: ["https://github.com/SejuneOh"],
}
