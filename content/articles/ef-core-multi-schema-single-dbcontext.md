---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "EF Core 단일 DbContext 다중 스키마"
notion_slug: ef-core-multi-schema-single-dbcontext
notion_date: 2026-12-15
notion_category: Backend
notion_tags: EF Core, .NET, SQL Server, Database Schema
notion_summary: EF Core는 ToTable의 두 번째 인자로 스키마를 지정하면 한 DbContext에서 여러 SQL 스키마의 테이블을 함께 다룰 수 있다. 쓰기 전용 이관 도구처럼 격리가 필요 없는 경우 DbContext를 하나로 묶으면 연결과 트랜잭션 경계가 단순해진다.
notion_published: false
source_notes:
  - knowledge/ef-core-multi-schema-single-dbcontext.md
source_hash: b826ce9ee88a
generated_at: 2026-12-15T08:05:00Z
---

**스키마가 여러 개라고 DbContext도 여러 개일 필요는 없다.** 서비스가 bounded context마다 SQL 스키마를 나눠 쓰고, 스키마마다 DbContext를 하나씩 두는 구조는 흔하다. 같은 DB 인스턴스 안에서 주문은 `sales`, 배송은 `shipping` 스키마에 사는 식이다. 그런데 이 DB에 데이터를 밀어 넣는 이관 도구를 만들 때도 그 구조를 그대로 따라야 할까.

EF Core는 한 DbContext 안에서 여러 스키마의 테이블을 자유롭게 다룬다. 엔티티 설정에서 `ToTable`에 스키마 이름만 넘기면 된다.

## 스키마는 엔티티 설정에서 정한다

`IEntityTypeConfiguration`의 `Configure` 안에서 `builder.ToTable("테이블", "스키마")`를 호출하면 그 엔티티는 해당 스키마의 테이블에 매핑된다.

```csharp
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

public sealed class OrderRecord
{
    public required string OrderNo { get; set; }
    public decimal Total { get; set; }
}

public sealed class OrderRecordConfig : IEntityTypeConfiguration<OrderRecord>
{
    public void Configure(EntityTypeBuilder<OrderRecord> b)
    {
        b.ToTable("Orders", "sales");
        b.HasKey(o => o.OrderNo);
    }
}
```

배송 엔티티도 같은 방식으로 `shipping` 스키마를 지정한다.

```csharp
public sealed class ShipmentRecord
{
    public int Id { get; set; }
    public required string OrderNo { get; set; }
    public required string Carrier { get; set; }
}

public sealed class ShipmentRecordConfig : IEntityTypeConfiguration<ShipmentRecord>
{
    public void Configure(EntityTypeBuilder<ShipmentRecord> b)
    {
        b.ToTable("Shipments", "shipping");
        b.HasKey(s => s.Id);
    }
}
```

남은 일은 두 설정을 한 컨텍스트에 등록하는 것뿐이다.

```csharp
public sealed class ImportDbContext(DbContextOptions<ImportDbContext> options)
    : DbContext(options)
{
    public DbSet<OrderRecord> Orders => Set<OrderRecord>();
    public DbSet<ShipmentRecord> Shipments => Set<ShipmentRecord>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.ApplyConfiguration(new OrderRecordConfig());
        model.ApplyConfiguration(new ShipmentRecordConfig());
        base.OnModelCreating(model);
    }
}
```

## 왜 하나로 묶었나

스키마별 DbContext 분리는 서비스 쪽의 bounded context 격리가 목적이다. 단순히 INSERT만 하는 쓰기 전용 도구에는 그 격리 원칙이 할 일이 없다.

연결 문자열도 하나다. 같은 DB의 다른 스키마일 뿐인데 DbContext가 여럿이면 DI 등록, 트랜잭션, 연결 풀을 중복으로 관리하게 된다.

가장 큰 이득은 트랜잭션 경계다. 서로 다른 스키마의 두 테이블에 함께 들어가야 하는 행을 트랜잭션 하나로 묶을 수 있다.

```csharp
public sealed class OrderImporter(ImportDbContext db)
{
    public async Task SaveAsync(OrderRecord order, ShipmentRecord shipment, CancellationToken ct = default)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        db.Orders.Add(order);       // sales.Orders
        db.Shipments.Add(shipment); // shipping.Shipments
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
```

## 조심할 점

`ToTable`의 두 번째 인자를 빠뜨리면 엔티티는 기본 스키마에 잡힌다. SQL Server라면 `dbo`, PostgreSQL이라면 `public`이다. EF Core는 이 불일치를 컴파일 타임에 잡아 주지 않아서, 실제 DB에 대고 돌려 보는 dry-run 단계에서야 드러난다.

권한도 확인해야 한다. 서비스 쪽 DbContext들은 스키마별로 다른 DB 계정을 쓰고 있을 수 있다. 하나로 묶은 컨텍스트는 단일 계정으로 붙으므로, 그 계정에 모든 대상 스키마의 INSERT 권한이 있어야 한다.

마지막으로 이 방식은 데이터 쓰기에 관한 이야기다. `dotnet ef migrations add`로 관리하는 스키마 변경은 스키마별 컨텍스트에서 따로 관리되며, 스키마를 바꾸지 않는 도구라면 신경 쓸 필요가 없다.

지금 쓰는 엔티티 설정을 열어 `ToTable` 호출에 스키마 인자가 빠진 곳이 없는지 검색해 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
