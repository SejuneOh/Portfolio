/*
  표지 페이지 셸 (#286). 머리말·바닥글 없이 화면 한 장을 그린다.
  공개 페이지 공통 셸은 app/(site)/layout.tsx 다 — 표지만 그 밖에 둔다.
*/
export default function CoverLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
