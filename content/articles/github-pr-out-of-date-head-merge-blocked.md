---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "GitHub PR \"Head branch is out of date\" 머지 막힘"
notion_slug: github-pr-out-of-date-head-merge-blocked
notion_date: 2026-12-15
notion_category: DevOps
notion_tags: GitHub, Git, Pull Request, Branch Protection
notion_summary: 릴리스 PR이 mergeable UNKNOWN, Head branch is out of date, head sha didn't match 세 증상으로 동시에 막히는 경우가 있다. 원인은 브랜치 보호 규칙의 계보 검사와 PR 객체의 낡은 head 스냅샷이 겹친 것이고, 브랜치 최신화와 PR 재동기화로 푼다.
notion_published: false
source_notes:
  - knowledge/github-out-of-date-head.md
source_hash: 4891817f317d
generated_at: 2026-12-15T08:05:00Z
---

**머지 버튼이 안 눌리는 이유는 하나가 아닐 수 있다.** 개발 브랜치를 main으로 올리는 릴리스 PR을 머지하려는데 계속 실패한다. 화면은 "Checking for the ability to merge automatically..."에서 멈춰 있고, 머지를 누르면 `Head branch is out of date. Review and try the merge again.`가 뜬다. 브랜치를 갱신하려고 `gh pr update-branch`를 실행하면 이번엔 `head sha didn't match the current head ref`로 거부된다.

세 메시지가 한꺼번에 나오니 무엇부터 봐야 할지 헷갈린다. 하나씩 떼어 보면 원인은 두 가지가 동시에 걸린 것이다.

## UNKNOWN은 실패가 아니다

먼저 무한 스피너부터 정리한다. GitHub은 PR의 mergeability를 비동기로 계산한다. 필드를 처음 조회하면 계산 작업을 큐에 넣고 `UNKNOWN`을 돌려준다. 몇 초에서 수십 초 뒤 다시 조회하면 `MERGEABLE`이나 `CONFLICTING`으로 확정된다.

즉 조회 자체가 재계산을 트리거한다. 몇 번 더 조회하면 풀리는 상태이므로, 이것만으로 머지가 영영 막히지는 않는다. 진짜 문제는 그다음 두 메시지다.

## out of date는 충돌이 아니라 계보 문제다

브랜치 보호 규칙에 "Require branches to be up to date before merging"이 켜져 있으면, base에 head가 아직 갖지 않은 커밋이 하나라도 있을 때 머지가 막힌다. 내용이 완전히 같아도 커밋 SHA가 다르면 계보상 뒤처진 것으로 판정된다.

흔한 경로는 hotfix다. 정규 흐름을 거치지 않고 hotfix를 main에 바로 머지하면 main에 머지 커밋이 생긴다. 개발 브랜치는 그 커밋을 갖고 있지 않으니 behind가 되고, 다음 릴리스 PR이 막힌다.

그렇다면 개발 브랜치에 main을 머지해 push하면 끝나야 한다. 그런데 여기서 세 번째 메시지가 나온다.

## PR의 head가 브랜치보다 낡을 수 있다

가장 헷갈리는 부분이다. head 브랜치에 새 커밋을 push했는데도 PR 객체의 `head.sha`가 예전 tip에 머물러 있는 경우가 있다. 동기화 지연으로 생기는 현상이다. 이때 브랜치 ref는 최신이지만 PR head만 낡았고, `update-branch`는 SHA 불일치로 거부되며, 머지는 PR에 기록된 낡은 head로 시도되니 여전히 out of date가 뜬다.

더 위험한 점도 있다. 머지는 PR의 head 스냅샷으로 진행되므로, 그대로 통과하면 최신 브랜치가 아니라 옛 커밋이 머지될 수 있다. 그래서 브랜치 ref와 PR head를 직접 비교해 보는 것이 진단의 핵심이다.

```bash
# behind 커밋 수. 0이어야 머지 가능
git fetch origin
git rev-list --count origin/develop..origin/main

# 브랜치 실제 tip과 PR이 기억하는 head 비교. 다르면 PR 객체가 낡은 것
gh api repos/OWNER/REPO/git/refs/heads/develop --jq .object.sha
gh api repos/OWNER/REPO/pulls/PR_NUMBER --jq .head.sha
```

## 해결 순서

behind를 먼저 해소하고, 그래도 PR head가 낡아 있으면 PR을 닫았다 다시 연다. 다시 열면 GitHub이 head ref를 새로 읽어 동기화한다.

```bash
# 1. head 브랜치에 base를 머지해 behind 해소
git switch develop
git merge --no-edit origin/main
git push origin develop

# 2. PR head가 여전히 옛 SHA면 재동기화
gh pr close PR_NUMBER --repo OWNER/REPO
gh pr reopen PR_NUMBER --repo OWNER/REPO
```

다시 연 뒤에는 head가 새 tip으로 잡혔는지, 상태가 CLEAN인지 확인하고 머지한다. 이 과정에서 필수 CI 체크가 다시 돌 수 있으니 통과를 기다려야 한다. 예방은 더 간단하다. hotfix를 main에 직접 넣었다면 곧바로 main을 개발 브랜치로 백머지한다.

다음에 릴리스 PR이 out of date로 막히면, 버튼을 다시 누르기 전에 `git/refs`의 SHA와 `pulls`의 `head.sha`부터 나란히 찍어 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
