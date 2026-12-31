---
tags:
  - type/blog-post
  - status/needs-review
notion_title: 외부 ID 정규화와 중복 제거 순서
notion_slug: normalize-external-ids-before-dedup
notion_date: 2026-12-31
notion_category: Backend
notion_tags: Data Ingestion, Data Quality, Python, Regex
notion_summary: 외부에서 모은 ID에는 날짜, 프리뷰, 버전 꼬리가 붙어 같은 항목이 여러 건으로 쌓인다. 꼬리가 붙은 ID를 버리면 정작 필요한 항목까지 사라질 수 있다. 버리기 전에 기본 ID로 접는 정규화 규칙과 Python 예제, 경계 사례를 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-09-heurm-106-scraper-model-id-granularity-filter.md
source_hash: 15cefbc20464
generated_at: 2026-12-31T04:12:08Z
---

**꼬리표가 붙은 ID를 걸러 냈더니 정작 보여 줘야 할 항목까지 사라진다.** 외부 변경 기록이나 카탈로그에서 데이터를 모을 때 만나기 쉬운 문제다. 중복을 줄이려던 필터가 원본을 지운다.

## 같은 항목이 여러 이름으로 들어온다

모아 온 ID를 그대로 키로 쓰면 `lamp-2.5-pro`와 `lamp-2.5-pro-preview-2025-03`은 서로 다른 항목이다. 중복 검사는 문자열이 같은지만 보니 둘 다 통과한다. 날짜가 붙은 프리뷰나 번호로 고정한 버전이 나올 때마다 검토할 초안이 한 건씩 늘어난다.

실제로 한 변경 기록에서 뽑은 고유 ID가 44개였다. 실험용, 날짜형 프리뷰, 번호 고정판, 용도가 다른 변종이 섞여 있었다.

가장 먼저 떠오르는 해법은 꼬리가 붙은 ID를 전부 버리는 것이다. 규칙이 단순하고 결과도 깔끔하다. 문제는 어떤 항목은 깨끗한 ID로 한 번도 등장하지 않는다는 점이었다. 날짜형 프리뷰 이름으로만 올라온 주력 항목은 필터를 거치면 흔적 없이 없어진다.

## 두 실수의 값이 다르다

어느 쪽으로 틀릴지는 비용을 비교해 정했다. 필요 없는 초안이 하나 더 생기면 사람이 보고 거부하면 된다. 반면 놓친 항목은 화면에 나타나지 않으니 빠졌다는 사실조차 알기 어렵다.

그래서 버리는 규칙은 최소로 두고, 나머지는 기본 ID로 접는다. 수집한 항목이 곧바로 공개되지 않고 초안으로 들어가기 때문에 가능한 선택이다. 검토 단계가 없다면 저울이 달라진다.

- **제외**: 실험용이거나 다루는 범위 밖이 분명한 것
- **정규화**: 프리뷰, 날짜, 번호처럼 같은 항목의 다른 표기인 것
- **유지**: `pro`, `mini`처럼 등급을 뜻해 실제로 다른 항목인 것

## 꼬리를 반복해서 떼어 낸다

상품 코드를 모으는 상황으로 바꾼 예제다. 표준 라이브러리만 쓴다.

```python
import re

EXCLUDED = re.compile(r"(?:^|-)(?:sample|refurb)(?:-|$)")
TAIL = re.compile(r"-(?:preview|latest|\d{4}-\d{2}|\d{3})$")


def normalize(raw):
    code = raw.strip().lower().replace(".", "-")
    while True:
        shorter = TAIL.sub("", code)
        if shorter == code:
            return code
        code = shorter


def collect(raw_codes):
    kept, dropped = {}, []
    for raw in raw_codes:
        if EXCLUDED.search(raw.strip().lower()):
            dropped.append(raw)
        else:
            kept.setdefault(normalize(raw), raw)
    return kept, dropped


feed = [
    "lamp-2.5-pro-preview-2025-03",
    "lamp-2.5-pro",
    "lamp-2.5-mini",
    "desk-3-preview-2025-04",
    "chair-1.5-002",
    "chair-sample-0801",
]
kept, dropped = collect(feed)
print(list(kept))  # ['lamp-2-5-pro', 'lamp-2-5-mini', 'desk-3', 'chair-1-5']
print(dropped)     # ['chair-sample-0801']

assert all(normalize(code) == code for code in kept)
```

프리뷰로만 들어온 `desk-3`이 살아남고, 두 번 나온 `lamp-2-5-pro`는 하나로 합쳐진다. 꼬리는 겹쳐 붙기도 하므로 더 줄지 않을 때까지 반복한다. 마지막 `assert`는 이미 정규화한 값을 다시 넣어도 그대로인지 본다. 이 성질이 깨지면 재수집 때 키가 달라져 중복이 돌아온다.

점을 하이픈으로 바꾸는 줄도 같은 이유로 있다. 직접 입력한 데이터는 `1-5`, 수집한 데이터는 `1.5`로 적혀 있으면 같은 항목이 두 줄이 된다. 변환은 수집기마다 넣지 않고 공용 함수 한 곳에 둔다. 그래야 다음 수집기가 같은 실수를 되풀이하지 않는다.

앞의 44개에 이런 방식을 적용하니 20개가 제외되고, 남은 24개는 14개로 합쳐졌다.

## 규칙이 지나치게 먹는 경우

정규식은 의미를 모른다. 위 규칙에서 `lamp-3.500`은 `lamp-3`이 된다. 소수점 뒤 세 자리를 번호 꼬리로 착각한 것이다. 지금 데이터에 없는 형태라면 받아들일 수 있지만, 나타나는 순간 서로 다른 항목이 조용히 합쳐진다.

그래서 실제로 수집한 ID 목록을 테스트 데이터로 고정하고, 제외한 건수를 로그로 남기는 편이 안전하다. 건수가 갑자기 뛰면 규칙이 새 이름 형식을 잘못 읽고 있다는 신호일 수 있다.

수집기를 운영한다면 최근에 들어온 ID를 모두 뽑아 정규화 전후를 나란히 놓아 본다. 합쳐지면 안 되는 두 항목이 같은 값이 됐는지부터 찾는다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
