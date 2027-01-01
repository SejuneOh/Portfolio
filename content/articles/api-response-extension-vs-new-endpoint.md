---
tags:
  - type/blog-post
  - status/needs-review
notion_title: API 응답 확장과 새 엔드포인트 선택 기준
notion_slug: api-response-extension-vs-new-endpoint
notion_date: 2027-01-01
notion_category: Backend
notion_tags: API Design, TypeScript, Data Visualization
notion_summary: 화면에 이력 그래프 하나를 더할 때 새 엔드포인트부터 만들 필요는 없다. 서버가 이미 읽고 버리는 데이터라면 기존 응답에 필드를 더하는 편이 싸다. 두 방식을 가르는 기준과 TypeScript 예제, 서버와 클라이언트가 계산을 나누는 법을 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-28-price-history-viz-architecture.md
source_hash: a1860046dcd9
generated_at: 2027-01-01T04:11:56Z
---

**서버가 이미 읽어 놓고 버리는 데이터가 있다면, 새 엔드포인트보다 응답 확장이 먼저다.** 비교 화면에 가격 추이 그래프를 더하는 작업에서 이 선택을 만났다. 화면은 최신 가격 하나만 보여 주고 있었고, 이력은 DB에 모두 쌓여 있었다.

## 새 엔드포인트가 깔끔해 보이는 이유

이력만 돌려주는 주소를 따로 두면 관심사가 나뉜다. 나중에 상품 상세 화면이 생기면 그대로 쓸 수도 있다. 설계도 위에서는 이쪽이 더 단정하다.

그런데 그래프가 들어갈 곳은 상세 화면이 아니라 이미 있는 비교 창이었다. 주소를 나누면 창을 열 때 요청과 쿼리가 하나씩 더 생긴다. 게다가 상세 화면은 아직 없었다. 없는 화면을 위해 지금 비용을 내는 셈이다.

반대로 비교 API의 코드를 열어 보니 대표 가격을 고르려고 두 상품의 이력 전체를 이미 읽고 있었다. 하나만 고르고 나머지는 버렸다.

| 기준 | 기존 응답 확장 | 새 엔드포인트 |
|---|---|---|
| 추가 쿼리 | 없음 | 있음 |
| 추가 왕복 | 없음 | 있음 |
| 응답 크기 | 커짐 | 그대로 |
| 단일 상품 화면 재사용 | 함수 추출 필요 | 자연스러움 |

그래서 응답을 넓히는 쪽을 골랐다. 늘어나는 것은 직렬화할 데이터뿐이고 마이그레이션도 필요 없다.

## 기존 필드는 건드리지 않는다

확장이 안전하려면 더하기만 해야 한다. 아래 예제에서 `latest`는 원래 있던 값이고, `history`와 `higherIsBetter`가 새로 붙은 필드다.

```typescript
type Quote = { day: string; amount: number; currency: string; unit: string };
type Series = { latest: Quote; history: Quote[]; higherIsBetter: boolean };

function toSeries(quotes: Quote[]): Series[] {
  const groups = new Map<string, Quote[]>();
  for (const quote of quotes) {
    const key = JSON.stringify([quote.currency, quote.unit]);
    groups.set(key, [...(groups.get(key) ?? []), quote]);
  }
  return [...groups.values()].map((group) => {
    const history = group.sort((a, b) => a.day.localeCompare(b.day));
    return { latest: history[history.length - 1], history, higherIsBetter: false };
  });
}

function changeRate({ history }: Series): number | null {
  if (history.length < 2 || history[0].amount === 0) return null;
  const first = history[0].amount;
  return ((history[history.length - 1].amount - first) / first) * 100;
}

const series = toSeries([
  { day: "2026-03-01", amount: 8, currency: "USD", unit: "box" },
  { day: "2026-01-01", amount: 10, currency: "USD", unit: "box" },
  { day: "2026-02-01", amount: 9000, currency: "KRW", unit: "box" },
]);
for (const item of series) {
  console.log(item.latest.currency, item.history.length, changeRate(item));
}
// USD 2 -20
// KRW 1 null
```

통화와 단위가 같은 값만 한 묶음으로 만든다. 달러와 원화를 한 선에 이으면 가격이 폭등한 것처럼 보이기 때문이다. 정렬도 서버에서 끝낸다. 화면마다 순서를 다시 맞추게 두면 어느 한 곳은 빠뜨린다.

## 계산은 뜻과 표현으로 나눈다

필드를 정하고 나면 변화율을 누가 계산할지가 남는다. 기준은 그 값이 데이터의 뜻인지 화면의 표현인지다.

- **서버**: 묶는 기준, 정렬 순서, 값이 오르면 좋은지 나쁜지
- **클라이언트**: 변화 폭과 방향, 점이 두 개 미만일 때 보여 줄 모습

가격은 내려야 좋고 점수는 올라야 좋다. 이 차이를 클라이언트가 항목 이름을 보고 추측하면 새 항목이 생길 때마다 색이 틀릴 수 있다. 그래서 `higherIsBetter`를 서버가 내려 준다. 반면 점이 하나뿐일 때 그래프를 숨길지 말지는 화면 사정이니 응답에 담지 않는다.

이렇게 JSON 모양을 먼저 확정하면 서버와 클라이언트 작업을 나눠 동시에 진행할 수 있다.

## 나눌 때가 오면 나눈다

응답 확장은 공짜가 아니다. 필드가 늘수록 이력이 필요 없는 호출자도 그만큼 더 받는다. 한 상품만 크게 보는 화면이 생기면 그때는 전용 엔드포인트가 맞다. 시계열을 만드는 부분을 `toSeries`처럼 따로 떼어 두면 새 주소에서도 같은 함수를 부르면 된다.

새 엔드포인트를 만들려던 참이라면, 먼저 그 화면이 이미 부르는 API의 코드를 열어 읽고 나서 버리는 데이터가 있는지 확인한다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
