---
tags:
  - type/blog-post
  - status/needs-review
notion_title: 파서의 fallback 기본값이 만드는 오염 데이터
notion_slug: parser-fallback-value-pollutes-data
notion_date: 2027-01-01
notion_category: Backend
notion_tags: Data Ingestion, Data Quality, Python, Regex
notion_summary: 변경 기록을 읽는 파서가 이름을 못 찾을 때 그럴듯한 기본값을 돌려주면, 실패가 정상 데이터로 저장된다. 하드코딩 목록과 fallback을 걷어내고 동사와 ID 패턴으로 추출하는 Python 예제, 이미 쌓인 데이터를 지우는 순서를 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-09-102-anthropic-google-model-launch-extraction.md
source_hash: 0638dd2cab2a
generated_at: 2027-01-01T04:11:56Z
---

**파서가 이름을 못 찾았을 때 돌려주는 기본값은 실패를 정상 데이터로 바꿔 놓는다.** 외부 변경 기록에서 신제품 출시 소식을 모으는 수집기에서 겪은 일이다. 공개 목록에 존재하지 않는 제품의 출시가 수십 건 올라와 있었다.

## 실패가 성공처럼 보인 과정

수집기에는 아는 제품 이름을 적어 둔 목록이 있었다. 문장에 그 이름이 있으면 해당 제품으로, 없으면 "일반 제품" 같은 기본값으로 저장했다.

여기에 문제 둘이 겹쳤다. 하나는 찾는 위치였다. 한 수집기는 제품명이 든 항목 대신 날짜 제목을 넘겼고, 다른 수집기는 목록 태그만 읽어 문단에 적힌 발표를 놓쳤다. 또 하나는 목록이 낡아 새 제품이 아예 빠져 있었다는 점이다.

둘 다 이름을 못 찾았다고 드러났어야 할 상황이다. 하지만 기본값이 그 자리를 채웠고, 날짜를 버전으로 쓰던 탓에 날짜마다 가짜 출시가 한 건씩 생겼다. 제품과 상관없는 API나 도구 변경 항목까지 출시로 둔갑했다.

## 목록을 늘리는 대신 규칙을 바꾼다

가장 빠른 수정은 목록에 새 이름을 더하는 것이다. 오탐도 적다. 다만 신제품이 나올 때마다 코드를 고쳐야 하니, 낡은 목록이라는 원인이 그대로 남는다.

그래서 이름을 외우는 대신 출시 문장의 모양을 보기로 했다. 항목 하나가 다음 세 조건을 모두 만족해야 출시로 친다.

- 출시를 뜻하는 표현이 있다
- 제품 ID 형식에 맞는 문자열이 있다
- 종료나 지원 중단을 뜻하는 표현이 없다

상품 소식으로 바꾼 예제다.

```python
import re

LAUNCH = re.compile(r"\b(?:launched|released|introducing|now available)\b", re.I)
ENDING = re.compile(r"\b(?:deprecat\w*|retir\w*|discontinu\w*|no longer available)\b", re.I)
SKU = re.compile(r"\b(?:lamp|desk)-[a-z0-9]+(?:[.-][a-z0-9]+)*", re.I)


def find_launch(line):
    if ENDING.search(line) or not LAUNCH.search(line):
        return None
    match = SKU.search(line)
    return match.group().lower() if match else None


notes = [
    "We've launched Lamp Five (lamp-5-mini).",
    "Released desk-3.5-pro, our new standing desk.",
    "Released a faster checkout page.",
    "lamp-2 is deprecated. lamp-5-mini is now available.",
    "Meet the brand new desk-4!",
]
for note in notes:
    print(find_launch(note))
# lamp-5-mini
# desk-3.5-pro
# None
# None
# None
```

세 번째 문장은 출시 표현은 있지만 제품이 없다. 예전 코드라면 기본값으로 저장됐을 항목이다. 이제는 `None`을 돌려주고 아무것도 만들지 않는다.

## 놓치는 쪽의 비용

마지막 두 줄은 이 규칙의 약점이다. 종료 안내와 출시가 한 문장 묶음에 있으면 제외가 이기고, 정해 둔 표현을 벗어난 발표는 지나친다. 패턴 방식은 새 이름을 알아서 따라가는 대신 이런 누락을 떠안는다.

누락은 받아들이고 사람이 직접 등록하는 길을 남겼다. 반대 방향의 실수인 오탐은 초안 상태로 막는다. 새로 짠 추출 규칙은 아직 검증되지 않았으니, 결과를 바로 공개하지 않고 사람이 확인한 뒤 발행한다.

## 이미 쌓인 데이터를 치운다

코드를 고쳐도 저장된 가짜 제품은 남는다. 관리 화면에서 하나씩 거부하기에는 많았고, 삭제용 API를 상시로 열어 두면 위험한 통로가 늘어난다. 스키마 마이그레이션에 데이터 삭제를 섞으면 모든 환경에서 실행된다.

그래서 한 번만 쓰는 SQL로 정했다. DB 스냅샷을 만들고, 트랜잭션 안에서 `SELECT`로 대상을 먼저 확인한 뒤, 가짜 제품의 식별자만 정확히 지정해 지운다. 외래 키가 연쇄 삭제로 묶여 있다면 하위 행까지 함께 사라지므로 그 범위도 미리 본다.

fallback 코드가 사라졌으니 같은 가짜 이름은 다시 만들어지지 않는다. 기본값을 남겨 둔 채 데이터만 지웠다면 다음 수집 때 되살아났을 것이다.

운영 중인 파서가 있다면 저장된 데이터에서 fallback 기본값과 같은 이름이 몇 건인지 세어 본다. 0이 아니라면 그만큼의 실패가 성공으로 기록된 것이다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
