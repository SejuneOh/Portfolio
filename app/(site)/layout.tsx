import TopNav from "../../components/topNav"
import MobileHeader from "../../components/mobileHeader"
import Footer from "../../components/footer"

/*
  공개 페이지 셸 (#286).

  종이 지면 위에 머리말 · 본문 · 바닥글을 1040px 폭으로 놓는다. 예전 계측 콘솔의 파형 배경
  (InstrumentBg)은 걷어냈다 — 긴 글을 읽는 화면에 움직이는 배경은 방해가 된다.

  홈(/)은 이 셸 밖에 있다. 머리말 없는 표지 한 장이라 app/(cover) 그룹이 따로 그린다.

  인쇄: 내비·푸터는 각 컴포넌트가 print:hidden 을 가진다. 여기서는 문서가 종이 폭을 다 쓰게만
  하면 된다 — /about/resume 가 이 레이아웃 안에 있어서 필요한 처리다.
*/
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-5 md:px-6 print:p-0">
      <div className="mx-auto max-w-[1040px] print:max-w-none">
        <a
          href="#main"
          className="sr-only rounded-[3px] bg-lime px-3 py-2 text-sm font-semibold text-[color:var(--lime-ink)] focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
        >
          본문으로 건너뛰기
        </a>
        <MobileHeader />
        <TopNav />
        <main id="main" className="min-w-0 py-10 md:py-14 print:py-0">
          {children}
        </main>
        <Footer />
      </div>
    </div>
  )
}
