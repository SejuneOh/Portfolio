import Link from "next/link"

/*
  워드마크 june/notes (#286). 실명 대신 June 으로 표기한다.
  사선만 강조색이다 — 메인 표지의 큰 로고와 같은 어법(터미널 경로)을 작게 쓴 것이다.
*/
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="june/notes 표지로" className={`w-fit ${className}`}>
      <span className="font-logo text-[16px] font-semibold leading-none tracking-[-0.01em] text-ink">
        june<span className="text-accent">/</span>notes
      </span>
    </Link>
  )
}
