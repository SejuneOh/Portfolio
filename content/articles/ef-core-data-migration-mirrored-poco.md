---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "EF Core 데이터 이관용 미러링 POCO"
notion_slug: ef-core-data-migration-mirrored-poco
notion_date: 2026-12-21
notion_category: Backend
notion_tags: EF Core, .NET, Data Migration, Architecture
notion_summary: 과거 데이터를 새 시스템 DB로 옮길 때 대상 도메인 어셈블리를 참조하면 정적 팩토리가 도메인 이벤트를 발행하고 타임스탬프를 현재 시각으로 덮어쓴다. 대상 테이블 컬럼만 미러링한 POCO와 IEntityTypeConfiguration으로 직접 INSERT하는 패턴과, 그 대가인 컬럼 정의 중복을 관리하는 법.
notion_published: false
source_notes:
  - knowledge/migrator-self-defined-poco-pattern.md
source_hash: d3d9e3439204
generated_at: 2026-12-21T04:30:00Z
---

**이관 도구는 도메인 모델을 쓰지 않는 편이 안전할 때가 있다.** 옛 시스템의 데이터를 새 시스템 DB로 옮기는 도구를 만들면, 새 시스템의 도메인 어셈블리를 참조해 엔티티를 만들고 저장하고 싶어진다. 코드도 재사용되고 매핑도 한 곳에 모인다. 그런데 대상 도메인이 제대로 설계돼 있을수록 이 길은 막힌다.

## 정적 팩토리가 과거 데이터를 망가뜨린다

잘 짠 도메인 aggregate는 보통 public 생성자를 열어 두지 않는다. `Order.Place(...)` 같은 정적 팩토리로만 만들 수 있고, DbContext도 `internal sealed`로 감춰 둔다. 새 주문을 받는 실시간 경로에서는 이게 맞는 설계다. 문제는 이관 도구가 이 팩토리를 거칠 때 생긴다.

팩토리는 세 가지 일을 함께 한다. 먼저 도메인 이벤트를 발행한다. 이관 중에 "주문 생성" 이벤트가 메시지 버스로 나가면 외부 플랫폼으로 알림이 다시 발송될 위험이 있다. 다음으로 생성 시각을 서버 현재 시각으로 강제한다. 3년 전 주문이 오늘 만들어진 것처럼 저장되면 과거 기록으로서 가치가 사라진다. 마지막으로 불변식을 검사한다. 지금 규칙에 맞지 않는 과거 데이터는 아예 들어가지 못한다.

## 컬럼만 미러링한 POCO로 직접 INSERT한다

그래서 도메인 객체를 만들지 않는 쪽을 택했다. 이관 도구 안에 대상 테이블 컬럼과 1:1로 대응하는 POCO를 따로 정의하고, 대상 시스템의 엔티티 설정을 컬럼 단위로 따라 적는다. POCO에는 비즈니스 로직도 검증도 없다. 그저 데이터를 담는 그릇이다.

```csharp
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

public enum OrderChannel { Web, Phone, Store }

public sealed class LegacyOrderRecord
{
    public Guid OrderId { get; set; }
    public Guid CustomerId { get; set; }
    public OrderChannel Channel { get; set; }
    public string? Note { get; set; }
    public DateTimeOffset PlacedAt { get; set; }
}

public sealed class LegacyOrderRecordMap : IEntityTypeConfiguration<LegacyOrderRecord>
{
    public void Configure(EntityTypeBuilder<LegacyOrderRecord> e)
    {
        e.ToTable("Orders", "sales");
        e.HasKey(o => o.OrderId);
        e.Property(o => o.OrderId).ValueGeneratedNever();
        e.Property(o => o.Channel).HasConversion<string>().HasMaxLength(20);
        e.Property(o => o.Note).HasMaxLength(1000);
    }
}

public sealed class ImportDbContext(DbContextOptions<ImportDbContext> options) : DbContext(options)
{
    public DbSet<LegacyOrderRecord> Orders => Set<LegacyOrderRecord>();

    protected override void OnModelCreating(ModelBuilder mb)
        => mb.ApplyConfiguration(new LegacyOrderRecordMap());
}
```

쓰기 쪽은 트랜잭션 경계만 명시한다. `SaveChangesAsync`가 만드는 것은 평범한 INSERT뿐이다. aggregate 인스턴스를 만들지 않았으니 도메인 이벤트도 나가지 않고, `PlacedAt`은 원본 값 그대로 들어간다.

```csharp
public sealed class OrderImporter(ImportDbContext db)
{
    public async Task ImportAsync(LegacyOrderRecord row, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        db.Orders.Add(row);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
```

전체 구조는 POCO, 설정, DbContext 하나, 원본 DTO를 POCO로 옮기는 매퍼, 위의 쓰기 클래스로 끝난다. 매퍼에도 비즈니스 로직은 넣지 않는다. 필드를 옮겨 담기만 한다.

## 미러링에서 자주 틀리는 곳

컬럼을 따라 적는 일은 단순하지만 놓치기 쉬운 지점이 몇 개 있다.

- **enum 저장 형식.** 대상 시스템이 `HasConversion<string>()`으로 enum을 문자열로 저장한다면 이관 쪽도 똑같이 써야 컬럼 타입이 맞는다. enum 타입 자체는 이관 도구 안에 따로 정의하면 된다.
- **`ValueGeneratedNever()`.** 빠뜨리면 EF Core가 기본 키를 새로 할당하려 든다. 원본 ID를 그대로 옮기려는 의도와 정면으로 부딪힌다.
- **owned type.** `OwnsOne`으로 묶인 값 객체도 POCO로 따로 정의한다. .NET 10의 EF Core에서는 `OwnsOne(...).ToJson()`으로 JSON 컬럼 매핑도 된다.
- **`[NotMapped]` 필드.** 대상 엔티티에서 매핑되지 않는 속성은 POCO에 만들지 않는다.

## 대가는 컬럼 정의 중복이다

이 패턴에는 분명한 비용이 있다. 같은 컬럼 정보가 대상 시스템의 엔티티 설정과 이관 도구의 설정, 두 곳에 산다. 대상 쪽에서 컬럼을 추가하거나 타입이나 인덱스를 바꿔도 이관 도구는 알아채지 못한다.

그래서 위험한 기간을 좁히는 장치를 함께 둔다. 이관 전후 일정 기간 동안 대상 시스템의 EF 마이그레이션을 동결해 스키마가 움직이지 않게 한다. 그리고 dry-run을 시작하는 시점의 대상 저장소 커밋 SHA를 기록해 두고 그 버전에 맞춰 미러링한다. 중복을 없애지는 못해도, 어긋날 수 있는 순간을 관리할 수 있는 크기로 줄인다.

반대로 생각하면 얻는 것도 분명하다. 대상 어셈블리를 참조하지 않으니 의존이 끊기고, 이벤트가 나가지 않는다는 것을 코드 구조 자체가 보장한다. 규칙으로 지키는 것이 아니라 애초에 그런 경로가 없다.

이관 도구를 만들고 있다면, 지금 저장 경로에서 대상 도메인의 정적 팩토리나 생성자를 호출하는 곳이 있는지 검색해 본다. 하나라도 있다면 그 호출이 이벤트를 발행하거나 시각을 덮어쓰는지부터 확인한다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
