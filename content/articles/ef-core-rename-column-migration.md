---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "EF Core 컬럼 이름 변경과 RenameColumn"
notion_slug: ef-core-rename-column-migration
notion_date: 2026-12-18
notion_category: Backend
notion_tags: EF Core, .NET, Migration, SQL Server
notion_summary: EF Core에서 컬럼 이름을 바꿀 때 엔티티에 옛 프로퍼티와 새 프로퍼티를 함께 두면 마이그레이션이 RenameColumn이 아니라 AddColumn으로 만들어져 기존 데이터가 새 컬럼으로 옮겨지지 않는다. 옛 프로퍼티를 지우고 새 이름만 남겨야 하는 이유와, 생성된 마이그레이션 파일을 직접 열어 확인해야 하는 이유.
notion_published: false
source_notes:
  - knowledge/ef-core-rename-column-migration.md
source_hash: 977560991a9d
generated_at: 2026-12-18T04:11:06Z
---

**컬럼 이름 하나 고쳤을 뿐인데 데이터가 새 컬럼으로 넘어오지 않는다.** 오타 난 컬럼 이름을 바로잡는 일은 사소해 보인다. 그런데 EF Core 엔티티를 어떻게 고치느냐에 따라 마이그레이션은 이름 변경이 될 수도, 컬럼 추가가 될 수도 있다. 둘의 결과는 완전히 다르다.

## 프로퍼티 두 개를 함께 두면 AddColumn이 된다

예를 들어 `Customer` 엔티티에 `ShippingAdress`라는 오타 컬럼이 있다고 하자. 기존 코드가 깨질까 봐 옛 프로퍼티는 남겨 두고 올바른 이름의 프로퍼티를 하나 더 추가하고 싶어진다.

```csharp
public class Customer
{
    public int Id { get; set; }
    public string? ShippingAdress { get; set; }   // 오타가 있는 기존 이름
    public string? ShippingAddress { get; set; }  // 새로 추가한 올바른 이름
}
```

이 상태로 `dotnet ef migrations add`를 돌리면 EF Core는 이것을 이름 변경으로 보지 않는다. 엔티티에 프로퍼티가 하나 늘었으니 컬럼도 하나 늘리는 `AddColumn`을 만든다. 새 컬럼은 기본값으로 채워지고, 실제 데이터는 옛 컬럼에 그대로 남는다. 애플리케이션이 새 프로퍼티를 읽기 시작하는 순간 값이 전부 비어 보이게 된다.

## 옛 프로퍼티를 지우면 RenameColumn이 나온다

해법은 의외로 단순하다. 옛 프로퍼티를 지우고 새 이름의 프로퍼티만 남긴다.

```csharp
public class Customer
{
    public int Id { get; set; }
    public string? ShippingAddress { get; set; }
}
```

이렇게 바꾸고 마이그레이션을 만들면 EF Core가 `RenameColumn`을 생성한다. 생성 결과는 대략 아래 모양이다.

```csharp
using Microsoft.EntityFrameworkCore.Migrations;

public partial class FixShippingAddressTypo : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.RenameColumn(
            table: "Customers",
            name: "ShippingAdress",
            newName: "ShippingAddress");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.RenameColumn(
            table: "Customers",
            name: "ShippingAddress",
            newName: "ShippingAdress");
    }
}
```

SQL Server에서는 이 마이그레이션이 내부적으로 `sp_rename`으로 실행된다. 데이터를 옮기지 않고 이름만 바꾸므로 기존 값이 그대로 보존된다.

## 콘솔 출력만 믿으면 안 된다

까다로운 점은 `dotnet ef migrations add`가 끝났을 때 콘솔만 봐서는 Rename이 만들어졌는지 Add가 만들어졌는지 알 수 없다는 것이다. 명령은 어느 쪽이든 똑같이 성공으로 끝난다. 그래서 생성된 마이그레이션 `.cs` 파일을 반드시 열어 `RenameColumn`이 들어 있는지 눈으로 확인해야 한다.

EF Core가 이름 변경을 감지하지 못하는 경우도 있다. 그럴 때는 생성된 `AddColumn`과 `DropColumn`을 지우고 `RenameColumn`으로 직접 고쳐 쓰면 된다. 마이그레이션 파일은 자동 생성물이지만 손대면 안 되는 파일은 아니다.

지금 이름을 바꾸려는 컬럼이 있다면, 마이그레이션을 만든 직후 생성된 파일에서 `AddColumn`을 검색해 의도하지 않은 컬럼 추가가 섞여 있지 않은지 확인한다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
