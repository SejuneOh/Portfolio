---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "EF Core 마이그레이션에 섞인 DropIndex"
notion_slug: ef-core-migration-unintended-index-drop
notion_date: 2026-12-22
notion_category: Backend
notion_tags: EF Core, .NET, Migration, Code Review
notion_summary: 컬럼 이름만 바꿨는데 EF Core 마이그레이션에 관계없는 DropIndex가 함께 들어올 때가 있다. EF Core가 현재 모델을 스냅샷과 비교해 차이를 모두 담기 때문이다. 생기는 조건, 불필요한 변경을 줄이는 재생성 절차, 줄만 지우기 전에 확인할 것을 정리한다.
notion_published: false
source_notes:
  - knowledge/ef-core-migration-auto-detected-changes.md
source_hash: 2db3cf73395e
generated_at: 2026-12-22T04:12:12Z
---

**컬럼 이름 하나만 고쳤는데 마이그레이션이 인덱스를 지우려 한다.** 오타를 바로잡고 `dotnet ef migrations add`를 돌렸다. 파일을 열어 보니 원하던 이름 변경 아래에, 손댄 적 없는 테이블의 `DropIndex`가 줄줄이 붙어 있다.

예제로 옮기면 이런 모양이다. 의도한 것은 첫 번째 호출뿐이다.

```csharp
using Microsoft.EntityFrameworkCore.Migrations;

public partial class FixProductCategoryTypo : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // 의도한 변경
        migrationBuilder.RenameColumn(
            name: "Catgory", table: "Products", newName: "Category");

        // 건드린 적 없는 테이블
        migrationBuilder.DropIndex(
            name: "IX_Orders_CurrencyCode", table: "Orders");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateIndex(
            name: "IX_Orders_CurrencyCode", table: "Orders", column: "CurrencyCode");

        migrationBuilder.RenameColumn(
            name: "Category", table: "Products", newName: "Catgory");
    }
}
```

## EF Core는 내 의도가 아니라 차이를 본다

공식 문서의 설명대로 EF Core는 현재 모델을 이전 모델의 스냅샷과 비교해 마이그레이션을 만든다. 비교 대상은 방금 고친 엔티티 하나가 아니라 모델 전체다. 스냅샷과 모델이 이미 어긋나 있었다면, 그동안 쌓인 차이가 다음 마이그레이션에 한꺼번에 실린다.

어긋남이 생기는 길은 크게 셋이다. 이전 마이그레이션에서 인덱스를 손으로 추가하거나 제거한 경우, 다른 브랜치의 모델 변경으로 스냅샷이 달라진 경우, 그리고 버전 업그레이드 등으로 EF Core의 Convention이 바뀐 경우다. 그래서 이름만 바꾼 사람이 남이 남긴 차이까지 떠안게 된다.

## 데이터가 남아 있어서 더 지나치기 쉽다

`DropIndex`는 데이터를 지우지 않는다. 손실이 없으니 가볍게 보이지만, 그 인덱스에 기대던 조회는 느려질 수 있다. 코드 리뷰에서도 마찬가지다. 자동 생성 파일이라는 이유로 대충 넘기면 제목은 "오타 수정"인데 내용은 인덱스 삭제인 PR이 그대로 병합된다.

마이그레이션을 만든 직후에는 두 파일을 함께 본다. 하나는 생성된 `.cs` 파일이고, 다른 하나는 `ModelSnapshot`의 diff다. 앞의 파일은 DB에 무엇을 할지, 뒤의 파일은 EF Core가 앞으로 무엇을 기준으로 삼을지 보여 준다.

## 스냅샷을 되돌리고 다시 만든다

브랜치 차이가 원인으로 보이면 스냅샷을 기준 브랜치의 것으로 맞춘 뒤 다시 생성한다. 아직 공유하지도, DB에 적용하지도 않은 마이그레이션일 때의 절차다.

```bash
# 방금 만든 마이그레이션 파일을 먼저 지운 다음 실행한다
git fetch origin
git merge origin/main
git checkout origin/main -- Migrations/AppDbContextModelSnapshot.cs
dotnet ef migrations add FixProductCategoryTypo
```

공식 문서도 두 브랜치에서 마이그레이션이 갈라졌을 때 비슷한 순서를 권한다. 내 마이그레이션을 제거하되 모델 변경은 남기고, 동료의 변경을 병합한 뒤, 마이그레이션을 다시 추가하는 것이다.

다시 만들어도 `DropIndex`가 남는다면 모델에 그 인덱스가 정말 없다는 뜻이다. 이때는 의도된 변경인지 팀과 먼저 확인한다. 해당 줄을 손으로 지우는 방법도 있지만, 스냅샷에는 인덱스가 없는 상태로 남는다는 점을 알고 지워야 한다. 계속 필요한 인덱스라면 `HasIndex`로 모델에 선언해 두는 편이 낫다. 그래야 모델과 스냅샷, DB가 같은 이야기를 한다.

지금 열려 있는 PR 가운데 마이그레이션이 든 것을 하나 골라 `DropIndex`를 검색하고, PR 제목이 설명하지 않는 줄이 있는지 확인한다.

## 참고

- [Migrations Overview (EF Core 공식 문서 원본)](https://github.com/dotnet/EntityFramework.Docs/blob/main/entity-framework/core/managing-schemas/migrations/index.md)
- [Migrations in Team Environments (EF Core 공식 문서 원본)](https://github.com/dotnet/EntityFramework.Docs/blob/main/entity-framework/core/managing-schemas/migrations/teams.md)

이 글은 AI가 사실을 기반으로 작성한 글입니다.
