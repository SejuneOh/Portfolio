---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Playwright로 인쇄 쪽수와 화면 렌더 검증"
notion_slug: playwright-print-pdf-page-count-screenshot
notion_date: 2026-12-21
notion_category: Frontend
notion_tags: Playwright, Print CSS, Next.js, Testing
notion_summary: 인쇄 쪽수가 완료 조건인 페이지는 눈짐작 대신 헤드리스 브라우저로 PDF를 떠서 쪽수를 센다. Playwright page.pdf와 pypdf로 쪽수와 쪽별 배분을 재는 방법과, 지연 애니메이션의 both 채움 모드, 갓 띄운 서버의 CSS 누락, 숨겨진 요소를 잡는 셀렉터라는 스크린샷 함정 셋.
notion_published: false
source_notes:
  - knowledge/portfolio-resume-print-verify.md
source_hash: 8cf87b49e8ea
generated_at: 2026-12-21T04:30:00Z
---

**인쇄 쪽수는 눈으로 세지 말고 PDF를 떠서 센다.** 이력서처럼 A4 두 쪽에 맞춰야 하는 페이지가 있다. 이런 페이지의 print CSS 여백은 보통 내용을 두 쪽에 겨우 밀어 넣으려고 조여 둔 값이라, 문장 몇 줄만 늘어도 세 쪽으로 넘어간다. 브라우저 인쇄 미리보기를 열어 확인하는 방법은 매번 손이 가고 전후 비교도 어렵다.

## page.pdf로 뜨고 pypdf로 센다

Playwright를 쓰면 화면 캡처와 PDF 생성을 한 스크립트에서 할 수 있다. Chrome CLI의 `--headless --print-to-pdf`로도 PDF는 나오지만, 요소 단위로 잘라 찍거나 모션을 끄는 제어가 불편하다. Playwright는 `reducedMotion`, `deviceScaleFactor`, `locator.screenshot()`, `page.pdf()`를 모두 API로 준다.

```javascript
const { chromium } = require("playwright");

async function capture(url) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1400 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(async () => { await document.fonts.ready; });

  await page.screenshot({ path: "screen.png", fullPage: true });
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: "print.pdf", format: "A4", printBackground: true });
  await browser.close();
}

capture(process.argv[2] ?? "http://localhost:3000/resume");
```

`document.fonts.ready`를 기다리는 줄은 빼면 안 된다. 웹폰트가 자리 잡기 전에 찍으면 줄바꿈 위치가 달라지고, 쪽수도 따라 흔들린다.

쪽수는 Python의 `pypdf`로 센다. 쪽 수만 보면 "두 쪽 안에 들어갔다"는 것까지만 알 수 있으니, 쪽별 텍스트 줄 수도 함께 뽑아 배분을 본다.

```python
import sys
from pypdf import PdfReader

reader = PdfReader(sys.argv[1] if len(sys.argv) > 1 else "print.pdf")
print(f"pages: {len(reader.pages)}")
for index, pdf_page in enumerate(reader.pages, start=1):
    lines = [ln for ln in pdf_page.extract_text().splitlines() if ln.strip()]
    print(f"page {index}: {len(lines)} lines")
```

채움 비율을 좌표로 계산하고 싶어질 수 있는데 주의가 필요하다. `extract_text(visitor_text=...)`가 넘겨 주는 `tm[5]`는 텍스트 공간의 y 값이라, CTM을 적용하지 않으면 페이지 좌표가 아니다. 그대로 계산하면 100%를 넘는 값이 나온다. 쪽별 줄 수로 비교하는 편이 안전하다.

전후 비교는 로컬 빌드 둘보다 배포된 프리뷰 둘을 같은 스크립트로 찍는 쪽이 싸고 정확하다. 기준 커밋과 변경 커밋이 이미 각각 프리뷰로 떠 있다면 조건이 같은 전후 쌍이 바로 생긴다.

## 스크린샷에는 함정이 셋 있다

PDF 쪽수는 비교적 정직하지만, 같은 스크립트로 찍는 화면 캡처는 엉뚱한 결과를 내기 쉽다. 셋 다 실제로 걸렸다.

첫째는 등장 애니메이션이다. 섹션마다 `animation: rise .7s ease both`에 `animation-delay`를 주면, `both` 채움 모드 때문에 지연이 끝나기 전까지 `from` 상태인 `opacity: 0`이 유지된다. 그 사이에 찍으면 뒤쪽 섹션과 푸터가 통째로 비어 보인다. 처음에는 렌더 버그로 오해하기 딱 좋다. CSS에 `@media (prefers-reduced-motion: reduce)` 규칙이 있다면 위 예제처럼 `reducedMotion: "reduce"`를 켜서 최종 상태를 찍는다. Chrome CLI라면 `--force-prefers-reduced-motion`이 같은 역할을 한다.

```css
.section {
  animation: rise 0.7s ease both;
  animation-delay: var(--delay, 0s);
}

@media (prefers-reduced-motion: reduce) {
  .section { animation: none; }
}
```

둘째는 갓 띄운 `next start`의 첫 요청이다. 서버를 켠 직후 찍었더니 스타일 청크가 늦게 도착해 격자와 카드가 사라지고 텍스트만 흐르는 캡처가 나왔다. HTML만 한 번 요청해 데우는 것으로는 부족하다. 페이지가 참조하는 `/_next/static/` 아래 CSS 파일까지 미리 요청한 뒤 찍는다.

```bash
url="http://localhost:3000/resume"
for css in $(curl -s "$url" | grep -o '/_next/static/[^"]*\.css' | sort -u); do
  curl -s -o /dev/null "http://localhost:3000${css}"
done
```

셋째는 셀렉터다. `page.locator("header")`가 데스크톱 폭에서 숨겨진 모바일 헤더를 먼저 잡아 `element is not visible`로 타임아웃이 났다. 태그 이름만으로 고르지 말고 `header:has(h1)`이나 `section:has(dl)`처럼 내용으로 좁힌다.

## 인쇄 색 대비도 함께 본다

화면이 어두운 테마여도 인쇄는 흰 종이에 먹색으로 덮는 경우가 많다. 근무 기간이나 짧은 설명처럼 8~12px로 작게 찍히는 보조 텍스트는 읽어야 하는 정보라서, 흰 바탕 대비 4.5:1(WCAG AA)을 넘겨야 한다. 흐린 회색을 조금 더 흐리게 바꾸는 순간 기준 아래로 내려가기 쉽다.

인쇄 쪽수가 정해진 페이지가 있다면, 오늘 위 스크립트로 현재 배포본의 PDF를 한 번 떠서 쪽수와 쪽별 줄 수를 기준값으로 저장해 둔다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
