---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "수집 데이터 거부: DELETE 대신 Rejected 상태"
notion_slug: rejected-status-instead-of-delete-dedup
notion_date: 2026-12-30
notion_category: Backend
notion_tags: Database, Data Ingestion, Python, SQL
notion_summary: 자동 수집한 초안을 거부하면서 행을 지우면 다음 수집 때 같은 항목이 새 초안으로 돌아온다. 중복 검사가 볼 기록까지 사라지기 때문이다. Rejected 상태로 남기는 방법과 발행일을 서버에서 검증하는 이유를 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-09-d8-openai-draft-검토-발행-관리자-기능.md
source_hash: 478ff689bc35
generated_at: 2026-12-30T04:12:49Z
---

**거부한 초안을 지웠더니 다음 날 그대로 돌아온다.** 매일 데이터를 자동으로 수집하고, 사람이 확인한 것만 공개하는 구조에서 생기는 일이다. 버그처럼 보이지만 수집기는 시킨 대로 했을 뿐이다.

## 지운 행은 기억되지 않는다

수집기는 보통 같은 항목이 이미 있으면 건너뛰고 없으면 새로 넣는다. 그래야 몇 번을 돌려도 결과가 같다. 판단 근거는 테이블에 있는 행 하나뿐이다.

그래서 거부를 `DELETE`로 처리하면 근거도 함께 사라진다. 다음 실행 때 중복 검사는 "없음"이라고 답하고, 수집기는 같은 항목을 초안으로 다시 넣는다. 검토하는 사람은 매일 같은 것을 거부하게 된다.

행을 남기고 상태만 `rejected`로 바꾸면 이 고리가 끊긴다. 중복 검사가 그 행을 보고 건너뛴다.

| 방식 | 다음 수집 때 | 검토 목록 |
|---|---|---|
| 행 삭제 | 초안으로 다시 들어옴 | 계속 쌓임 |
| `rejected` 상태 | 건너뜀 | 비워진 채로 유지됨 |

## 두 방식을 나란히 돌려 보기

아래는 상품 수집을 흉내 낸 예제다. 메모리 DB만 쓰므로 그대로 실행해도 된다.

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("""
    CREATE TABLE product (
        sku TEXT PRIMARY KEY,
        state TEXT NOT NULL DEFAULT 'draft'
    )
""")


def collect(skus):
    for sku in skus:
        found = db.execute("SELECT 1 FROM product WHERE sku = ?", (sku,)).fetchone()
        if found is None:
            db.execute("INSERT INTO product (sku) VALUES (?)", (sku,))


def waiting():
    rows = db.execute("SELECT sku FROM product WHERE state = 'draft' ORDER BY sku")
    return [sku for (sku,) in rows]


feed = ["desk-01", "lamp-02"]
collect(feed)

db.execute("DELETE FROM product WHERE sku = 'desk-01'")
db.execute("UPDATE product SET state = 'rejected' WHERE sku = 'lamp-02'")
print(waiting())  # []

collect(feed)
print(waiting())  # ['desk-01']
```

거부한 직후에는 둘 다 목록에서 사라져 차이가 없다. 수집을 한 번 더 돌려야 삭제한 `desk-01`만 돌아온다. 화면만 눌러 보는 테스트로는 놓치기 쉬운 이유다.

공개 조회가 `published`인 행만 고르고 있었다면 새 상태를 더해도 고칠 곳이 없다. 반대로 "초안이 아닌 것"을 고르는 조회가 있다면 거부한 항목이 공개된다. 상태를 추가하기 전에 이 조건부터 확인한다.

## 발행할 때는 날짜를 다시 받는다

거부의 반대편인 발행에도 함정이 있었다. 수집한 데이터에 들어 있는 생성 시각은 실제 발표일이 아니었다. 그대로 공개하면 틀린 날짜가 사실처럼 보인다.

그래서 발행 요청에는 사람이 확인한 날짜를 반드시 넣게 했다. 서버는 날짜가 비었거나 해석할 수 없거나 오늘(UTC)보다 미래면 400을 돌려준다. 화면의 날짜 칸도 빈 값으로 시작한다. 추정한 날짜를 미리 채워 두면 확인하지 않고 누르기 쉽기 때문이다.

화면의 검사는 편의를 위한 것이고 최종 판단은 서버가 한다. 화면을 거치지 않은 요청도 같은 규칙에 걸려야 한다.

## 남는 부담

`rejected`는 사실상 영구 차단이다. 나중에 마음이 바뀌어도 수집기가 다시 올려 주지 않으니, 되돌리려면 따로 길을 만들거나 DB를 직접 고쳐야 한다. 잘못 누른 거부를 어떻게 복구할지는 미리 정해 두는 편이 좋다.

자동 수집을 운영하고 있다면 테스트 환경에서 항목 하나를 거부한 뒤 수집을 한 번 더 돌려 본다. 그 항목이 초안 목록에 다시 나타나는지만 보면 된다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
