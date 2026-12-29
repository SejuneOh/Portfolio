---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "EF Core enum 상태 컬럼과 HasDefaultValue 함정"
notion_slug: ef-core-enum-default-value-generated-never
notion_date: 2026-12-29
notion_category: Backend
notion_tags: EF Core, .NET, C#, Database
notion_summary: 기존 테이블에 초안·공개 상태 컬럼을 더할 때 HasDefaultValue를 쓰면, 코드에서 초안으로 저장한 행이 DB 기본값인 공개로 바뀔 수 있다. 별도 테이블 대신 상태 컬럼을 고른 이유와 ValueGeneratedNever로 명시한 값을 지키는 법, 조회 필터에서 조심할 점을 정리한다.
notion_published: false
source_notes:
  - decisions/2026-07-08-openai-draft-status-in-table-vs-candidate-table.md
source_hash: f64bf1880739
generated_at: 2026-12-29T04:13:14Z
---

**초안으로 저장한 행이 공개 상태로 들어갈 수 있다.** 이미 운영 중인 테이블에 상태 컬럼을 추가하면서 EF Core의 `HasDefaultValue`를 쓸 때 생기는 일이다. 컴파일도 되고 오류도 나지 않아서, 저장된 값을 직접 보기 전에는 알아채기 어렵다.

## 초안을 어디에 둘까

자동으로 수집한 데이터는 사람이 확인하기 전까지 공개 목록에 나오면 안 된다. 격리하는 방법은 크게 두 가지다.

| 방식 | 장점 | 비용 |
|---|---|---|
| 별도 후보 테이블 | 실수로 노출될 위험이 낮음 | 승격 로직, 인덱스와 DTO 중복 관리 |
| 같은 테이블의 상태 컬럼 | 새 테이블과 데이터 이관이 없음 | 공개 조회마다 필터 필요 |

나는 상태 컬럼을 골랐다. 혼자 운영하는 규모에서는 물리적 분리보다 단순함이 더 값졌다. enum을 문자열로 저장하는 방식도 이미 쓰고 있었다.

## 기본값이 두 군데에 있다

기존 행은 모두 공개된 데이터이니 마이그레이션에서는 `Live`로 채워야 한다. 그래서 컬럼 기본값을 `Live`로 둔다. 함정은 여기서 나온다.

`HasDefaultValue`를 붙이면 EF Core는 그 속성을 추가할 때 DB가 값을 만드는 속성(`ValueGenerated.OnAdd`)으로 다룬다. 이때 속성 값이 enum의 기본값, 즉 숫자 0인 멤버라면 지정하지 않은 값으로 보고 DB 기본값을 쓴다. `Pending`이 0번이면 코드에서 분명히 `Pending`을 넣었는데도 `Live`로 저장된다.

`ValueGeneratedNever()`를 함께 적으면 명시한 값이 그대로 들어간다.

```csharp
using Microsoft.EntityFrameworkCore;

public enum ListingState
{
    Pending = 0,
    Live = 1
}

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public ListingState State { get; set; }
}

public class CatalogContext : DbContext
{
    public CatalogContext(DbContextOptions<CatalogContext> options) : base(options) { }

    public DbSet<Product> Products => Set<Product>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        builder.Entity<Product>()
            .Property(p => p.State)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(ListingState.Live)
            .ValueGeneratedNever();
    }
}
```

DB 기본값은 기존 행을 채우는 데 쓰고, 새 행의 상태는 코드가 정한다. 역할이 나뉘는 셈이다. 대신 새 행을 만드는 코드는 상태를 빠뜨리지 않아야 한다. 위 예제에서 값을 넣지 않으면 `Pending`으로 저장된다.

## 남는 부담은 조회 쪽에 있다

저장이 맞아도 공개 조회에서 필터를 하나 빠뜨리면 초안이 그대로 나간다. 내 경우에는 목록, 다른 응답에 끼워 넣는 조회, 마지막 갱신 시각 계산까지 세 곳에 조건이 필요했다. 마지막 것은 목록이 아니라서 놓치기 쉽다.

조건을 한곳에 모아 두면 새 조회를 만들 때 찾기 쉽다. 아래 코드는 위 예제의 타입을 그대로 쓴다.

```csharp
using System.Linq;

public static class ProductQueries
{
    public static IQueryable<Product> OnlyLive(this IQueryable<Product> source) =>
        source.Where(p => p.State == ListingState.Live);
}
```

검토 화면이 없으면 초안은 조용히 쌓인다. 대기 중인 초안 수를 어딘가에 보이게 해 두는 일도 함께 챙긴다.

`HasDefaultValue`가 붙은 enum 속성이 있다면, 0번 멤버로 한 행을 저장한 뒤 DB에 들어간 값을 직접 조회해 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
