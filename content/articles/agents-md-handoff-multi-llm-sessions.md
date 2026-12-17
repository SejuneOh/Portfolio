---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "AGENTS.md와 handoff 파일로 여러 LLM 세션 운영"
notion_slug: agents-md-handoff-multi-llm-sessions
notion_date: 2026-12-17
notion_category: Developer Workflow
notion_tags: Claude Code, Codex, Gemini CLI, AGENTS.md, git includeIf, Agents
notion_summary: 여러 코드 에이전트와 여러 저장소를 함께 쓰면 계정과 진행 상태가 세션마다 흩어진다. 폴더 위치로 git 계정을 고르는 includeIf, 도구 공용 원본 지침 AGENTS.md, 세션 대신 파일에 상태를 두는 handoff 장부로 작업공간을 다시 짠 과정과 함정.
notion_published: false
source_notes:
  - knowledge/dev-workspace-multi-project-llm-sessions.md
source_hash: 8cc5e8be6a6b
generated_at: 2026-12-17T10:25:00Z
---

**세션은 쓰고 버리는 작업 공간이고, 상태는 파일에 있어야 한다.** 저장소가 수십 개로 늘고 Claude Code, Codex, Gemini CLI 같은 코드 에이전트를 번갈아 쓰기 시작하면 문제가 세 군데서 터진다. 개인 저장소 커밋에 회사 메일이 찍히고, 도구마다 읽는 지침 파일이 달라 같은 설명을 여러 번 하게 되고, 한 세션을 오래 붙잡은 탓에 컨텍스트가 수십만 토큰까지 불어난다. 하루를 들여 개발 폴더를 다시 짜면서 이 셋을 각각 파일 하나로 풀었다.

## 폴더가 계정을 정한다

가장 먼저 막은 것은 계정 혼선이다. git 사용자 정보가 전역 하나뿐이라 어느 저장소에서 커밋하든 같은 메일이 찍혔고, https remote 를 쓰던 일부 개인 저장소는 gh 에 로그인된 회사 계정으로 push 되고 있었다. 사람이 매번 계정을 바꾸는 방식은 언젠가 잊는다. 그래서 저장소가 놓인 폴더가 계정을 고르게 했다.

```ini
# ~/.gitconfig 예시
[includeIf "gitdir:~/dev/work/"]
	path = ~/.config/git/work.gitconfig
[includeIf "gitdir:~/dev/side/"]
	path = ~/.config/git/side.gitconfig

# ~/.config/git/side.gitconfig
[user]
	name = My Name
	email = user@example.com
[core]
	sshCommand = ssh -i ~/.ssh/id_side
```

규칙도 같이 정했다. 저장소에 `user.email` 을 따로 넣지 않고 원래 있던 로컬 설정은 지웠다. `gh auth switch` 로 계정을 바꾸지 않고, 현재 폴더를 보고 토큰을 고르는 작은 wrapper 를 앞에 둔다. 마지막으로 저장소마다 remote 주인, git 메일, gh 계정이 분류와 맞는지 검사하는 명령을 만들어 돌렸고, 재구성 뒤 불일치는 0이었다. worktree 안에서도 같은 계정이 잡힌다.

## 원본 지침은 AGENTS.md 하나

계정을 정리하고 나니 다음은 지침 파일이었다. 도구마다 찾는 파일 이름과 범위가 다르다.

| 도구 | 지침 파일 | 위로 찾는 범위 |
| --- | --- | --- |
| Claude Code | `CLAUDE.md` (없으면 `AGENTS.md`) | 상위 폴더 전부 |
| Codex | `AGENTS.md` | git 루트까지 |
| Gemini CLI | `GEMINI.md` (설정으로 `AGENTS.md` 추가) | `.git` 에서 멈춤 |

여기서 결론이 나온다. 원본은 `AGENTS.md` 로 두고, `CLAUDE.md` 에는 `@AGENTS.md` 한 줄과 Claude 전용 내용만 남긴다. 다만 저장소 밖 분류 폴더에 둔 지침은 Codex 와 Gemini 가 읽지 못한다. 그래서 각 도구의 전역 지침에 "작업공간 루트의 `AGENTS.md` 를 먼저 읽어라" 한 줄을 넣어 지도 한 장을 가리키게 했다. 팀이 함께 쓰는 저장소 안에는 AI 용 파일을 만들지 않고, 메모는 저장소 밖에 따로 둔다.

## 상태는 handoff 장부에

지침을 하나로 모아도 세션 기억은 도구끼리 호환되지 않는다. 그래서 진행 상태는 Markdown 장부 파일 한곳에만 둔다.

```yaml
---
status: waiting-approval   # active / blocked / waiting-approval / done
group: side
repo: todo-api
updated: 2026-01-05
---
```

본문 칸은 목표, 진행, 결정, 다음, 주의 다섯 개이고 5KB를 넘기지 않는다. 가장 중요한 칸은 "결정"이다. 대화에서만 정한 것은 새 세션이 볼 수 없기 때문이다. 이 장부가 있으니 세션 교대도 기계적으로 할 수 있다. 입력 토큰이 20만을 넘거나, 압축이 한 번이라도 일어났거나, 시작한 지 24시간이 지나면 교대한다. 교대할 때는 먼저 장부를 쓰게 하고 파일이 실제로 있는지, `updated` 가 오늘인지 확인한 뒤에야 세션을 내린다. 파일이 없으면 교대하지 않는다. 상태를 잃을 수 있어서다. 이렇게 띄운 새 세션은 정책과 장부만 읽고 약 7~8만 토큰에서 시작했다.

## 옮기면서 밟은 함정

폴더를 옮기면 경로에 묶인 설정이 함께 깨진다. 놓칠 뻔한 것은 MCP 서버 설정 값 안에 문자열로 들어 있던 옛 경로였다. 그대로 두었다면 다음 세션부터 그 MCP 가 저장소를 못 찾았을 것이다. 옛 경로를 쓰던 cron 하나는 이미 실패하고 있었다. 실행 중인 개발 서버가 옛 경로에 캐시 폴더를 다시 만드는 일도 있었으니, 옮기거나 지우기 전에 그 폴더를 cwd 로 쓰는 프로세스(`/proc/*/cwd`)부터 확인하는 편이 안전하다.

백그라운드로 띄운 세션은 "이 폴더를 신뢰할까요" 같은 확인 창에 답하지 못하고 멈춘다. 확인 기록을 설정 파일에 미리 써 넣는 방법은 auto mode 가 감독 우회로 보고 막았다. 결국 각 폴더를 사람이 한 번씩 직접 열어 답해 두고, 기록이 없는 폴더에서는 세션을 띄우지 않게 했다. 교대 기준이 정말 적절한지는 아직 모른다. [확인 필요: 며칠 운영한 뒤 20만 토큰, 압축 1회, 24시간 기준에 대한 실측]

## 다음 행동

회사와 개인 계정을 한 머신에서 섞어 쓰고 있다면, 오늘 `~/.gitconfig` 에 `includeIf "gitdir:..."` 두 줄부터 넣고 각 폴더에서 `git config user.email` 이 기대한 값으로 나오는지 확인해 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
