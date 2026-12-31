---
tags:
  - type/blog-post
  - status/needs-review
notion_title: 배포 버전을 최신 Git 태그 하나로 통일
notion_slug: release-version-single-git-tag-source
notion_date: 2026-12-31
notion_category: DevOps
notion_tags: CI/CD, Git, GitHub Actions, Versioning
notion_summary: 배포 단계마다 버전을 따로 계산하면 PR 제목과 실제로 빌드된 버전이 어긋난다. 태그는 첫 단계에서만 만들고 이후에는 그대로 쓰는 방식과, npm 중복 발행을 막는 법, git describe가 원격의 최신 태그를 놓칠 때 충돌을 피하는 스크립트를 정리한다.
notion_published: false
source_notes:
  - decisions/2026-06-01-omni-deployment-versioning.md
source_hash: 52301026f008
generated_at: 2026-12-31T04:12:08Z
---

**배포 PR 제목에는 v1.5.0이라고 적혀 있는데, 실제로 나간 빌드는 v1.4.3이다.** 여러 환경을 차례로 거치는 배포 파이프라인에서 이런 일이 생긴다. 한쪽 잡은 버전을 새로 계산하고, 다른 잡은 최신 태그를 읽기 때문이다.

## 버전을 두 곳에서 정하고 있었다

개발, 통합, 스테이징, 운영 순서로 승격하는 파이프라인이 있었다. 다음 환경으로 보내는 PR을 만드는 잡은 최신 태그에서 minor를 하나 올려 제목을 붙였다. 배포하는 잡은 `git describe --tags --abbrev=0`으로 읽은 태그를 그대로 빌드 버전에 넣었다.

정작 새 태그를 만드는 곳은 첫 단계의 patch 증가 한 군데뿐이었다. 제목에 적힌 minor 버전은 어디에도 존재하지 않는 셈이다. 배포를 맡은 사람은 틀린 라벨을 보고 판단하게 된다.

패키지 발행도 같은 틈에서 꼬인다. 스테이징과 운영이 통합 환경과 같은 태그를 읽으니, 잡마다 npm 발행을 넣어 두면 같은 버전을 거듭 올리려 한다. 레지스트리는 이를 거절하고, 배포에는 문제가 없는데도 잡이 실패로 표시된다.

## 태그는 한 단계에서만 만든다

선택지는 둘이었다.

| 방식 | 얻는 것 | 치르는 것 |
|---|---|---|
| 최신 태그를 끝까지 사용 | 한 릴리스가 한 버전, 고칠 곳이 적음 | 태그만 봐서는 어느 환경까지 갔는지 모름 |
| 환경마다 버전을 올리고 태그 추가 | 환경별 버전이 태그로 구분됨 | 태그 push와 중복 발행 방지 로직이 더 필요 |

첫 번째를 골랐다. 환경을 옮겼다고 기능이 늘어난 것은 아니니 minor를 올릴 이유가 없다. 스테이징에서 확인한 버전과 운영에 나간 버전이 같으면 추적도 단순하다.

바꾸는 일은 대부분 삭제였다. 이후 단계에서 minor를 계산하던 스텝을 지우고 PR 제목도 최신 태그를 쓰게 했다. npm 발행은 통합 단계에만 남겼다.

## 최신 태그가 정말 최신은 아닐 수 있다

규칙을 하나로 줄여도 함정이 남는다. `git describe`는 현재 커밋에서 거슬러 올라가 닿는 태그만 찾는다. squash 병합이나 rebase를 거치면 원격에는 있지만 지금 브랜치에서는 닿지 않는 태그가 생긴다.

이때 patch를 하나만 올리면 이미 있는 이름과 부딪혀 `git tag`가 실패한다. 그래서 비어 있는 번호가 나올 때까지 건너뛴다.

```bash
#!/usr/bin/env bash
set -euo pipefail

tag_exists() {
  git rev-parse -q --verify "refs/tags/$1" >/dev/null && return 0
  [ -n "$(git ls-remote --tags origin "refs/tags/$1")" ]
}

latest=$(git describe --tags --abbrev=0)
IFS=. read -r major minor patch <<< "${latest#v}"

patch=$((patch + 1))
while tag_exists "v$major.$minor.$patch"; do
  patch=$((patch + 1))
done

echo "v$major.$minor.$patch"
```

임시 저장소에서 돌려 보면 차이가 보인다. 현재 브랜치에서 닿는 태그는 `v1.4.0`이고, 다른 브랜치에 `v1.4.1`, 원격에만 `v1.4.2`가 있는 상태를 만들었다. 단순히 하나를 더하면 `v1.4.1`에서 충돌하지만 이 스크립트는 `v1.4.3`을 출력한다. 로컬과 원격을 모두 확인하는 이유가 여기 있다.

이 예제는 `v1.4.0` 같은 세 자리 태그만 가정한다. 태그가 하나도 없거나 `-rc.1` 같은 꼬리가 붙는 저장소라면 앞부분을 고쳐야 한다.

## 대신 감수하는 것

어떤 변경이 스테이징까지 갔는지는 이제 태그로 알 수 없다. 커밋이나 PR, 배포 기록을 봐야 한다. minor와 major도 자동으로 오르지 않으므로 필요할 때 사람이 태그를 만든다.

발행을 한 단계에 몰면 그 단계가 관문이 된다. 통합 환경 배포가 실패하면 그 버전의 패키지는 나오지 않고, 뒤 단계도 대신 올려 주지 않는다.

지금 쓰는 워크플로 파일에서 버전을 계산하는 줄을 모두 검색해 본다. 두 곳 이상이면 어느 쪽이 실제 빌드에 들어가는지부터 확인한다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
