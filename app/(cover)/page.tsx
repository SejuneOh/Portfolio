import Link from "next/link"
import JsonLd from "../../components/jsonLd"
import { SITE_URL, SITE_DESCRIPTION, AUTHOR } from "../../lib/site"

/*
  표지 (#286). 블로그에 들어가기 전에 보는 화면 한 장이다 — 로고와 "블로그 가기" 버튼 하나만 둔다.

  확정 시안 B안(프롬프트 타이포): 터미널에서 README 를 여는 장면을 빌려
    $ cat README
    june
    /notes▮
  를 크게 놓는다. 이름은 실명 대신 June 이다.

  여는 연출은 한 번뿐이다 — 두 줄이 한 글자씩 나타나고 커서가 깜빡인 뒤 선·문구·버튼이 올라온다.
  타이핑은 clip-path 로 오른쪽부터 걷어 낸다. **연출이 끝나면 clip-path 가 남지 않게
  animation-fill-mode 를 backwards 로 둔다.** both 로 두면 끝 상태(inset 0)가 남아
  기준선 아래로 내려가는 j 꼬리가 글자 상자에서 잘린다(시안 검토에서 잡힌 것).
  연출 중에도 잘리지 않게 inset 을 글자 바깥까지(-0.3em 등) 넓힌다.

  움직임 줄이기 설정이면 연출 없이 마지막 화면만 보인다(styles/globals.css 의 cover-* 규칙).
*/
export default function Cover() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: AUTHOR.name,
          jobTitle: AUTHOR.jobTitle,
          description: SITE_DESCRIPTION,
          url: SITE_URL,
          sameAs: AUTHOR.sameAs,
        }}
      />

      <div className="relative flex min-h-[100svh] flex-col overflow-hidden px-6 md:px-40">
        <p
          aria-hidden
          className="cover-fade absolute inset-x-6 top-5 flex justify-between font-[family-name:var(--font-jbmono)] text-[12px] text-muted md:inset-x-40 md:top-7"
        >
          <span>~/june</span>
          <span>utf-8 · ko</span>
        </p>

        <main className="flex flex-1 flex-col justify-center py-24">
          <p
            aria-hidden
            className="cover-fade font-[family-name:var(--font-jbmono)] text-[13px] leading-[1.6] text-muted md:text-[15px]"
          >
            <span className="font-semibold text-accent">$</span> cat README
          </p>

          <h1
            aria-label="june/notes"
            className="mt-3 font-[family-name:var(--font-jbmono)] text-[76px] font-semibold leading-[0.98] tracking-[-0.045em] text-ink md:mt-4 md:text-[148px]"
          >
            <span aria-hidden className="cover-type-1 block w-max">
              june
            </span>
            <span aria-hidden className="mt-[0.12em] flex items-end">
              <span className="cover-type-2 block w-max">
                <span className="text-accent">/</span>notes
              </span>
              <span className="cover-cursor mb-[0.11em] ml-[0.07em] inline-block h-[0.7em] w-[0.26em] bg-lime" />
            </span>
          </h1>

          <span
            aria-hidden
            className="cover-rule mt-7 block w-full max-w-[820px] border-t-[1.5px] border-ink md:mt-10"
          />

          <div className="mt-5 flex max-w-[820px] flex-col items-start gap-6 md:mt-7 md:flex-row md:items-center md:justify-between">
            <p className="cover-rise-1 text-[16px] leading-[1.6] text-muted md:text-[18px]">
              실무에서 부딪힌 문제를
              <br />
              수치와 코드로 기록합니다
            </p>
            <Link
              href="/writing"
              className="cover-rise-2 group inline-flex h-14 shrink-0 items-center gap-3 rounded-lg bg-lime px-[26px] text-[17px] font-bold text-[color:var(--lime-ink)] transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-accent-hover"
            >
              블로그 가기
              <span aria-hidden className="font-[family-name:var(--font-jbmono)] font-semibold transition-transform group-hover:translate-x-[3px]">
                ↵
              </span>
            </Link>
          </div>
        </main>

        <p
          aria-hidden
          className="cover-fade absolute inset-x-6 bottom-5 flex justify-between font-[family-name:var(--font-jbmono)] text-[12px] text-muted md:inset-x-40 md:bottom-7"
        >
          <span>notes · blog</span>
          <span>-- INSERT --</span>
        </p>
      </div>
    </>
  )
}
