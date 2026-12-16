---
tags:
  - type/blog-post
  - status/needs-review
notion_title: ".NET HttpClient 재시도·타임아웃과 Polly"
notion_slug: dotnet-httpclient-polly-retry-timeout
notion_date: 2026-12-16
notion_category: Backend
notion_tags: .NET, HttpClient, Polly, Resilience
notion_summary: 외부 API 호출을 Polly로 감쌀 때는 재시도할 실패와 하지 않을 실패를 먼저 나누고, HttpClient.Timeout과 Polly 타임아웃이 어떻게 겹치는지 알아야 한다. 타임아웃이 TaskCanceledException으로 오는 이유와, 예외를 삼켜 재시도를 막는 조용한 실패를 피하는 법.
notion_published: false
source_notes:
  - knowledge/dotnet-http-resilience-glossary.md
source_hash: 5a29db776d9c
generated_at: 2026-12-16T04:20:00Z
---

**재시도 정책은 붙이는 것보다 무엇을 다시 시도할지 정하는 게 먼저다.** 외부 API가 가끔 실패한다고 `HttpClient`에 Polly 재시도를 걸어 두면 일단 안심이 된다. 그런데 로그에 `The request was canceled due to the configured HttpClient.Timeout of 100 seconds elapsing.` 같은 메시지가 계속 찍히고, 어떤 실패는 아예 재시도도 기록도 되지 않는다면 정책이 아니라 실패의 분류부터 다시 봐야 한다.

## 다시 시도할 실패와 아닌 실패

잠깐 기다렸다 다시 보내면 성공할 수 있는 실패를 transient failure라고 부른다. 네트워크 순간 끊김, 서버 과부하로 인한 5xx, 429 속도 제한, 타임아웃이 여기에 속한다. 반대로 400, 401, 404는 몇 번을 보내도 결과가 같은 permanent failure다.

Polly의 `HandleTransientHttpError()`는 5xx, 408, `HttpRequestException`을 기본으로 잡는다. 429는 들어 있지 않아서 직접 추가해야 한다. 401과 403도 포함되지 않으므로 인증 만료를 재시도로 풀고 싶다면 별도 분기가 필요하다.

재시도 간격은 지수 백오프로 늘린다. 2초, 4초, 8초처럼 간격을 벌리면 여러 클라이언트가 한꺼번에 다시 몰려드는 thundering herd를 줄일 수 있고, 여기에 지터를 섞으면 더 고르게 흩어진다.

```csharp
using System.Net;
using Microsoft.Extensions.DependencyInjection;
using Polly;
using Polly.Extensions.Http;

var services = new ServiceCollection();

services.AddHttpClient("catalog", client =>
    {
        client.BaseAddress = new Uri("https://api.example.com/");
        client.Timeout = TimeSpan.FromSeconds(30); // 요청 전체 상한
    })
    .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
    {
        PooledConnectionLifetime = TimeSpan.FromMinutes(10) // DNS 변경 반영
    })
    .AddPolicyHandler(CatalogPolicies.Retry())
    .AddPolicyHandler(Policy.TimeoutAsync<HttpResponseMessage>(10)); // 시도당 상한

static class CatalogPolicies
{
    public static IAsyncPolicy<HttpResponseMessage> Retry() =>
        HttpPolicyExtensions
            .HandleTransientHttpError()
            .OrResult(r => r.StatusCode == HttpStatusCode.TooManyRequests)
            .WaitAndRetryAsync(3, n => TimeSpan.FromSeconds(Math.Pow(2, n)));
}
```

## 타임아웃은 두 겹이다

위 설정에는 타임아웃이 두 개 있다. `HttpClient.Timeout`은 DNS 조회, 연결, 응답 대기를 모두 합친 요청 전체의 상한이고 기본값은 100초다. Polly 타임아웃은 각 시도에 걸린다. 두 개가 겹치면 짧은 쪽이 먼저 터진다. 위 예라면 시도마다 10초에서 잘린다.

헷갈리는 건 예외 타입이다. .NET 8 기준으로 `HttpClient.Timeout`을 넘기면 `HttpRequestException`이 아니라 `TaskCanceledException`이 오고, 그 `InnerException`에 `TimeoutException`이 들어 있다. `catch (HttpRequestException)`만 두면 타임아웃은 그대로 빠져나간다.

```csharp
public sealed class CatalogReader(HttpClient http)
{
    public async Task<string> GetProductJsonAsync(string productId, CancellationToken ct)
    {
        try
        {
            return await http.GetStringAsync($"products/{productId}", ct);
        }
        catch (TaskCanceledException ex) when (ex.InnerException is TimeoutException)
        {
            throw new CatalogUnavailableException($"timeout while reading {productId}", ex);
        }
    }
}

public sealed class CatalogUnavailableException(string message, Exception inner)
    : Exception(message, inner);
```

`InnerException`이 `TimeoutException`이 아니면 호출자가 넘긴 `CancellationToken`이 취소된 경우다. 둘을 구분해야 "느려서 끊긴 것"과 "사용자가 그만둔 것"이 로그에서 섞이지 않는다.

## 예외를 삼키면 재시도도 사라진다

가장 위험한 건 예외를 잡아 로그만 남기고 정상 반환하는 코드다. `HttpRequestException`의 `StatusCode`가 `null`이면 DNS 해석 실패, TCP 연결 실패, TLS handshake 실패, 연결 중간 절단처럼 요청이 서버에 닿지도 못한 경우다. 이걸 로그만 찍고 넘기면 호출자는 성공으로 안다. 백그라운드 잡 스케줄러는 예외가 던져져야 재시도 큐에 넣기 때문에, 이 잡은 성공으로 기록되고 다시는 돌지 않는다.

```csharp
catch (HttpRequestException ex) when (ex.StatusCode is null)
{
    logger.LogError(ex, "Network failure for {ProductId}", productId);
    throw; // 상위 재시도가 동작하도록 다시 던진다
}
```

재시도 계층이 겹치는 것도 같은 맥락의 함정이다. Polly가 N번, 호출 코드 안의 루프가 M번 재시도하면 최악의 경우 요청은 N×M번 나간다. Polly는 네트워크와 HTTP 수준 재시도를 맡고, 안쪽 루프는 JSON 파싱 실패처럼 의미 수준의 재시도만 맡도록 역할을 나눈다.

지금 코드에서 `catch (HttpRequestException` 를 검색해 `throw` 없이 끝나는 블록이 있는지 확인해 본다.

## 참고

- [Polly 공식 문서](https://www.pollydocs.org/)
- [Use IHttpClientFactory to implement resilient HTTP requests](https://learn.microsoft.com/en-us/dotnet/architecture/microservices/implement-resilient-applications/use-httpclientfactory-to-implement-resilient-http-requests)
- [HttpClient guidelines for .NET](https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines)

이 글은 AI가 사실을 기반으로 작성한 글입니다.
