---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Docker SQL Server와 bacpac으로 EF Core 마이그레이션 검증"
notion_slug: docker-sql-server-bacpac-migration-test
notion_date: 2026-12-18
notion_category: Backend
notion_tags: Docker, SQL Server, EF Core, Migration, sqlpackage
notion_summary: 빈 로컬 DB에서는 통과하던 EF Core 마이그레이션이 실제 데이터가 있는 DB에서는 다르게 동작할 수 있다. Docker로 SQL Server 2022 컨테이너를 띄우고 sqlpackage로 bacpac을 import해 운영과 비슷한 데이터에 마이그레이션을 미리 적용해 보는 절차와, tools18 경로·쉼표 포트·SINGLE_USER 같은 함정.
notion_published: false
source_notes:
  - knowledge/docker-mssql-migration-test-workflow.md
source_hash: 12219178124c
generated_at: 2026-12-18T04:11:06Z
---

**마이그레이션은 빈 DB가 아니라 데이터가 든 DB에서 시험해야 한다.** 컬럼 이름 변경이나 인덱스 정리처럼 스키마를 건드리는 EF Core 마이그레이션은 새로 만든 로컬 DB에서는 거의 늘 통과한다. 문제는 실제 데이터가 쌓인 DB에 적용했을 때다. 그 차이를 배포 전에 확인하려고, 운영과 비슷한 데이터를 담은 bacpac을 Docker SQL Server에 올려 마이그레이션을 먼저 돌려 보는 절차를 정리했다.

## SQL Server 컨테이너와 sqlpackage 준비

먼저 SQL Server 2022 컨테이너를 띄운다. 비밀번호는 자리표시자로 두었다.

```bash
docker run -d --name mssql-dev \
  -e "ACCEPT_EULA=Y" \
  -e "SA_PASSWORD=<YOUR_SA_PASSWORD>" \
  -p 1433:1433 \
  mcr.microsoft.com/mssql/server:2022-latest
```

bacpac을 DB로 되살리는 데는 `sqlpackage`가 필요하다. Linux에서는 내려받아 홈 디렉터리 아래 같은 고정 경로에 두면 이후 명령이 단순해진다.

## bacpac import에서 검증까지

준비가 끝나면 bacpac을 컨테이너의 SQL Server로 import한다.

```bash
~/sqlpackage/sqlpackage /Action:Import \
  /SourceFile:./backup/shop.bacpac \
  /TargetServerName:"localhost,1433" \
  /TargetDatabaseName:ShopDb \
  /TargetUser:sa /TargetPassword:'<YOUR_SA_PASSWORD>' \
  /TargetTrustServerCertificate:True
```

서버 이름이 `localhost:1433`이 아니라 `localhost,1433`인 점에 주의한다. SQL Server는 포트 구분자로 콜론이 아니라 쉼표를 쓴다. 수백 MB 규모의 bacpac이라면 import에 2분 정도가 걸린다.

DB가 올라오면 애플리케이션이 이 DB를 보도록 로컬 전용 설정 파일의 연결 문자열을 임시로 바꾼다.

```text
Server=localhost,1433;Database=ShopDb;User Id=sa;Password=<YOUR_SA_PASSWORD>;TrustServerCertificate=True;MultipleActiveResultSets=true
```

그다음 그 환경으로 마이그레이션을 적용한다. 마이그레이션이 든 프로젝트와 시작 프로젝트가 다르다면 둘 다 지정한다.

```bash
ASPNETCORE_ENVIRONMENT=Local dotnet ef database update \
  --project src/Shop.Data \
  --startup-project src/Shop.Api
```

결과는 컨테이너 안의 `sqlcmd`로 직접 조회해 확인한다.

```bash
docker exec mssql-dev /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P '<YOUR_SA_PASSWORD>' -C \
  -d ShopDb -Q "SELECT TOP 5 * FROM Customers"
```

여기서 두 가지가 자주 막힌다. SQL Server 2022 이미지의 `sqlcmd`는 `mssql-tools`가 아니라 `mssql-tools18` 아래에 있다. 그리고 TLS 인증서를 신뢰하도록 `-C` 플래그를 붙여야 연결된다. 검증이 끝나면 바꿔 둔 연결 문자열을 원래대로 돌려놓는다.

## 다시 시험하려면 DB를 지우고 다시 올린다

마이그레이션을 고친 뒤 처음 상태에서 다시 시험하려면 DB를 지우고 bacpac을 다시 import한다. 이때 그냥 `DROP DATABASE`만 하면 남아 있는 연결 때문에 실패할 수 있다. 먼저 `SINGLE_USER WITH ROLLBACK IMMEDIATE`로 활성 연결을 끊는다.

```bash
docker exec mssql-dev /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P '<YOUR_SA_PASSWORD>' -C \
  -Q "ALTER DATABASE ShopDb SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE ShopDb;"
```

삭제가 끝나면 앞의 import 명령을 그대로 다시 실행하면 된다.

다음에 스키마를 바꾸는 마이그레이션을 만들면, PR을 올리기 전에 위 컨테이너에 bacpac을 한 번 올려 `dotnet ef database update`를 먼저 돌려 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
