---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Vite 빌드타임 환경변수와 배포 결과 확인"
notion_slug: vite-build-time-env-deployed-bundle
notion_date: 2026-12-29
notion_category: Frontend
notion_tags: Vite, TypeScript, Deployment, Playwright
notion_summary: Vite의 VITE_ 환경변수는 빌드할 때 번들에 들어가므로 배포 대시보드에서 값만 바꿔서는 화면이 달라지지 않는다. 코드 기본값만 보고 배포 상태를 추론하다 공개 화면이 로그인 카드로 막힌 것을 놓친 과정과, 배포된 주소를 익명 브라우저로 확인하는 방법을 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-06-heurm-p0-게이트-버그-배포산출물-검증-교훈.md
source_hash: d395ebf65bb0
generated_at: 2026-12-29T04:13:14Z
---

**코드의 기본값은 배포된 화면을 보장하지 않는다.** 누구나 볼 수 있어야 하는 서비스를 익명 브라우저로 열었더니 주요 화면이 전부 로그인 카드였다. 데이터는 들어 있었고 API도 로그인 없이 200을 돌려줬다. 코드를 다시 읽어도 로그인 벽은 꺼져 있는 것이 기본값이었다.

## 코드는 맞고 번들은 달랐다

문제의 스위치는 Vite 환경변수였다. 같은 구조를 짧게 옮기면 이렇다.

```ts
/// <reference types="vite/client" />

export function isLoginRequired(flag: string | undefined): boolean {
  return flag === "true";
}

export const loginRequired = isLoginRequired(import.meta.env.VITE_REQUIRE_LOGIN);
```

변수를 설정하지 않으면 `false`가 된다. 저장소의 예시 환경 파일에도 `false`라고 적혀 있었다. 그런데 배포 플랫폼 대시보드의 빌드 환경변수에는 `true`가 들어 있었다. 인증 기능을 배포하면서 켜 둔 것으로 보인다.

이 값은 저장소에도, CI 설정에도, 배포 설정 파일에도 없었다. 코드 리뷰로는 찾을 수 없는 자리다.

## 값을 바꿔도 화면은 그대로다

그렇다면 대시보드에서 값을 `false`로 고치면 끝날까. 아니다. Vite의 빌드타임 환경변수는 번들에 구워진다. 이미 만들어진 파일은 예전 값을 품고 있으니, 값을 고친 뒤 다시 빌드하고 배포해야 한다.

| 한 일 | 배포된 화면 |
|---|---|
| 코드 기본값 확인 | 알 수 없음 |
| 대시보드 값만 변경 | 예전 값 그대로 |
| 값 변경 후 재빌드와 배포 | 새 값 반영 |

API 주소처럼 다른 `VITE_` 변수도 대시보드에만 있다면 사정이 같다. 최소한 어떤 변수가 어디에서 정해지는지는 운영 문서에 적어 둔다. 빌드 값을 저장소나 CI 쪽으로 옮기는 방법도 있지만, 배포 방식을 바꾸는 일이라 따로 판단할 문제다.

## 추론 대신 배포 주소를 연다

이 문제를 놓친 이유는 단순했다. 인증 기능을 점검하던 단계에서 "코드 기본값이 꺼짐이니 배포도 꺼짐"이라고 추론했고, 재빌드도 필요 없다고 판단했다. 배포된 번들은 아무도 보지 않았다.

반대로 문제를 찾은 방법은 로그인하지 않은 브라우저로 실제 주소를 여는 것이었다. 이 확인은 짧은 스크립트로도 옮길 수 있다. 아래 예제는 Playwright로 새 익명 컨텍스트를 열고, 공개 콘텐츠가 보이는지 검사한다.

```js
// check-public.mjs
import { chromium } from "playwright";

const [url, publicSelector] = process.argv.slice(2);
if (!url || !publicSelector) {
  console.error("usage: node check-public.mjs <url> <selector>");
  process.exit(2);
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await page.locator(publicSelector).first().waitFor({ state: "visible", timeout: 10_000 });
  console.log("public content is visible");
} catch (error) {
  console.error(`check failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
```

`node check-public.mjs https://example.com "main article"`처럼 실행한다. API 응답 코드만 보는 검사로는 이번 문제를 잡지 못한다. API는 처음부터 정상이었기 때문이다.

지금 운영 중인 서비스가 있다면 시크릿 창에서 배포 주소를 열고, 로그인하지 않은 사람에게 무엇이 보이는지 먼저 확인한다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
