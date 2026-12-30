---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "ASP.NET Core CORS origin 런타임 추가"
notion_slug: aspnet-core-cors-runtime-origin
notion_date: 2026-12-30
notion_category: Backend
notion_tags: ASP.NET Core, .NET, C#, CORS
notion_summary: 허용 origin을 앱 시작 때 한 번만 읽으면 나중에 등록한 도메인은 재시작 전까지 CORS에 막힌다. 메모리의 허용 목록을 실행 중에 고치는 방법과, 재시작·다중 인스턴스에서 드러나는 한계, preflight로 확인하는 법을 정리한다.
notion_published: false
source_notes:
  - knowledge/ch-v2-register-origin.md
source_hash: 3e059700cc49
generated_at: 2026-12-30T04:12:49Z
---

**DB에 새 도메인을 등록했는데도 브라우저는 계속 CORS 오류를 낸다.** 허용할 origin 목록을 앱이 시작할 때 한 번만 읽는 구조라면 당연한 결과다. 데이터는 바뀌었지만 실행 중인 프로세스는 예전 목록을 들고 있다.

재시작하면 풀린다. 문제는 지금 당장 재시작하기 어려울 때다. 이럴 때 쓸 수 있는 임시 수단이 메모리의 허용 목록을 직접 고치는 관리용 API다.

## 허용 목록을 실행 중에 고치기

아래는 같은 생각을 최소로 줄인 예제다. 목록을 싱글턴에 두고, CORS 정책은 요청이 올 때마다 그 목록을 본다.

```csharp
using System;
using System.Collections.Concurrent;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = WebApplication.CreateBuilder(args);

var registry = new OriginRegistry();
registry.TryAdd("https://shop.example.com");

builder.Services.AddSingleton(registry);
builder.Services.AddCors(options =>
    options.AddPolicy("Storefront", policy => policy
        .SetIsOriginAllowed(registry.Contains)
        .AllowAnyHeader()
        .AllowAnyMethod()));

var app = builder.Build();
app.UseCors("Storefront");

app.MapGet("/products", () => new[] { "Keyboard", "Mouse" });

// 예제라서 개발 환경에서만 연다. 운영에 둔다면 인증이 필요하다.
if (app.Environment.IsDevelopment())
{
    app.MapPost("/admin/origins", (OriginInput input, OriginRegistry store) =>
        Results.Ok(store.TryAdd(input.Url)));
}

app.Run();

public record OriginInput(string Url);

public class OriginRegistry
{
    private readonly ConcurrentDictionary<string, byte> _items =
        new(StringComparer.OrdinalIgnoreCase);

    public bool TryAdd(string origin) => _items.TryAdd(origin, 0);

    public bool Contains(string origin) => _items.ContainsKey(origin);
}
```

이미 있는 값을 넣으면 `false`가 돌아온다. 허용 목록을 바꾸는 API는 그 자체가 보안 설정이므로 아무나 부를 수 없게 막아야 한다.

## 추가했는데도 막힌다면

가장 흔한 원인은 문자열이 정확히 맞지 않는 것이다. origin은 scheme, host, port가 모두 같아야 같은 origin이다. 그래서 아래 값은 전부 `https://www.example.com`과 다르게 취급된다.

| 등록한 값 | 다른 점 |
|---|---|
| `https://example.com` | `www.` 없음 |
| `http://www.example.com` | scheme |
| `https://www.example.com/` | 끝의 슬래시 |

값이 맞는데도 막힌다면 preflight 요청이 앱까지 오는지 본다. 앞단의 CDN이나 게이트웨이가 `OPTIONS`를 막으면 목록을 아무리 고쳐도 소용없다. 브라우저 대신 `curl`로 헤더를 직접 본다.

```bash
curl -i -X OPTIONS 'https://api.example.com/products' \
  -H 'Origin: https://www.example.com' \
  -H 'Access-Control-Request-Method: GET'
```

응답에 `Access-Control-Allow-Origin: https://www.example.com`이 있으면 정상이다.

## 임시 수단으로만 쓰는 이유

이렇게 추가한 origin은 메모리에만 있다. 앱이 재시작하면 사라지므로 원본 데이터에도 같은 값을 저장해야 한다.

인스턴스가 여러 대면 더 헷갈린다. 추가 요청은 그중 한 대에만 닿고 나머지는 예전 목록을 그대로 쓴다. 로드 밸런서가 요청을 나눠 보내면 같은 페이지가 어떤 때는 되고 어떤 때는 막힌다. 모든 인스턴스에 각각 호출하거나, DB에 저장한 뒤 재시작하는 쪽이 안전하다.

지금 운영하는 앱의 허용 origin이 언제 읽히는지 코드에서 찾아본다. 시작할 때 한 번뿐이라면, 도메인 등록 절차에 재시작 단계를 적어 둔다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
