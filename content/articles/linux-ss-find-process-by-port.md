---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "ss로 포트를 쓰는 프로세스 찾기"
notion_slug: linux-ss-find-process-by-port
notion_date: 2026-12-23
notion_category: DevOps
notion_tags: Linux, CLI, ss, Networking
notion_summary: 포트가 이미 사용 중이라는 오류가 나면 ss -tlnp로 어떤 프로세스가 잡고 있는지 찾는다. 옵션을 하나씩 풀어 보고, grep 패턴에서 따옴표를 빠뜨리면 결과가 사라지는 함정과 종료하기 전에 확인할 것을 정리한다.
notion_published: false
source_notes:
  - knowledge/linux-cli-guide.md
source_hash: 0d732bfa8ef7
generated_at: 2026-12-23T04:12:14Z
---

**포트가 이미 사용 중이라면, 먼저 누가 쓰는지 본다.** 개발 서버를 띄우려는데 8080 포트가 잡혀 있다고 한다. 어제 끄지 않은 프로세스일 수도 있고, 전혀 다른 프로그램일 수도 있다. Linux에서는 `ss` 한 줄이면 찾을 수 있다.

```bash
ss -tlnp
```

## 옵션 네 개를 풀어 본다

외우기 어려워 보이지만 한 글자씩 뜻이 나뉜다.

| 옵션 | 의미 |
|------|------|
| `-t` | TCP 소켓만 표시 |
| `-l` | 연결을 기다리는 LISTEN 상태만 표시 |
| `-n` | 포트를 서비스 이름으로 바꾸지 않고 숫자로 표시 |
| `-p` | 소켓을 쓰는 프로세스 표시 |

`-n`이 빠지면 포트가 서비스 이름으로 바뀌어 나올 수 있다. 그러면 숫자로 검색해도 걸리지 않는다. 결과는 이런 모양이다.

```text
LISTEN 0 128 0.0.0.0:8080 0.0.0.0:* users:(("java",pid=1234,fd=10))
```

PID가 1234인 `java` 프로세스가 8080 포트에서 기다리고 있다는 뜻이다.

## grep 패턴에는 따옴표가 필요하다

목록이 길면 `grep`을 붙인다. 이때 `grep 8080`이라고만 쓰면 18080 같은 포트까지 함께 걸린다. 앞에는 콜론, 뒤에는 공백을 붙여 범위를 좁힌다.

```bash
ss -tlnp | grep -E ':8080\s'
```

여기서 따옴표의 위치가 중요하다. `\s`를 따옴표 밖에 두면 셸이 백슬래시를 먼저 없애 버린다.

```bash
# 잘못된 예: grep이 받는 패턴은 ':8080s'
ss -tlnp | grep -E ':8080'\s
```

이 명령은 오류를 내지 않는다. 숫자 뒤에 글자 `s`가 오는 줄을 찾다가 아무것도 출력하지 않을 뿐이다. 그래서 포트가 비어 있다고 착각하기 쉽다. 오류 메시지를 버리는 `2> /dev/null`까지 붙어 있으면 이상을 알아차릴 단서가 더 줄어든다.

`ss`의 필터를 쓰면 정규식 없이도 된다. `sport`는 내 쪽 포트를 가리킨다.

```bash
ss -tlnp 'sport = :8080'
```

## 결과가 이상하면 쪼개서 실행한다

긴 명령을 어디선가 복사해 왔다면 앞에서부터 한 조각씩 늘려 가며 실행한다. `ss -tlnp`만 먼저 돌려 원래 출력을 보고, 그다음 `grep`을 붙이는 식이다. 어느 조각에서 줄이 사라졌는지 보이면 원인도 좁혀진다. 위의 따옴표 실수도 이렇게 하면 바로 드러난다.

macOS처럼 `ss`를 쓰기 어려운 환경에서는 `lsof`가 같은 일을 한다. `netstat -tlnp`도 비슷한 결과를 주지만 지금은 구식으로 본다.

```bash
lsof -i :8080
```

## 끄기 전에 정체부터 확인한다

PID를 찾았다고 바로 `kill -9`를 붙이지는 않는다. `lsof -t -i :8080`은 PID만 뽑아 주므로 종료 명령과 엮기 편하지만, 그만큼 엉뚱한 프로세스를 끄기도 쉽다. `lsof -i`는 LISTEN 상태로 한정하지 않으면 그 포트에 접속한 클라이언트까지 보여 준다. `-sTCP:LISTEN`을 붙여 서버 쪽만 남기고, 무엇인지 먼저 본다.

```bash
ps -p "$(lsof -t -iTCP:8080 -sTCP:LISTEN | paste -sd, -)" -o pid,ppid,cmd
```

내가 띄운 프로세스가 맞으면 `kill <PID>`로 정상 종료를 먼저 요청한다. `-9`는 정리할 틈을 주지 않으므로 응답이 없을 때만 쓴다.

자주 쓰는 조회는 별칭으로 남겨 둘 만하다. 지금 `~/.bashrc`에 `alias ports='ss -tlnp'` 한 줄을 추가하고, 내 컴퓨터에서 어떤 포트가 열려 있는지 확인해 본다.

## 참고

- [ss(8) 매뉴얼 원본 (iproute2 공식 저장소)](https://github.com/iproute2/iproute2/blob/main/man/man8/ss.8)

이 글은 AI가 사실을 기반으로 작성한 글입니다.
