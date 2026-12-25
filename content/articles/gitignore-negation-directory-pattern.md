---
tags:
  - type/blog-post
  - status/needs-review
notion_title: ".gitignore 예외 규칙(!)이 무시되는 이유"
notion_slug: gitignore-negation-directory-pattern
notion_date: 2026-12-25
notion_category: Git
notion_tags: Git, gitignore, CI, Troubleshooting
notion_summary: 디렉터리를 통째로 제외하면 git이 그 안으로 내려가지 않아 느낌표로 적은 예외 규칙이 오류 없이 무효가 된다. 디렉터리 대신 내용을 제외하는 패턴으로 바꾸는 법과, git check-ignore -v의 종료 코드로 판정하면 안 되는 이유를 정리한다.
notion_published: false
source_notes:
  - knowledge/web-claude-code-automation-content-uploader.md
source_hash: 487cce7adfe6
generated_at: 2026-12-25T04:12:22Z
---

**제외한 디렉터리 안의 파일은 느낌표로 되살릴 수 없다.** 데이터 폴더를 `.gitignore`에 넣고, 꼭 필요한 CSV 하나만 `!`로 예외 처리했다고 하자. 내 컴퓨터에서는 잘 돈다. 그런데 저장소를 새로 클론한 환경에서는 그 파일이 없다며 작업이 실패한다.

파일이 내 디스크에는 있으니 로컬에서는 알아채기 어렵다. git은 예외 규칙이 쓸모없어졌다고 경고하지도 않는다. 매번 새로 클론하는 CI나 클라우드 VM에서 처음 드러나는 이유다.

## 디렉터리를 제외하면 안쪽은 보지 않는다

문제가 되는 설정은 이렇게 생겼다.

```gitignore
**/fixtures/
!**/fixtures/countries.csv
```

읽기에는 자연스럽다. fixtures 폴더를 제외하되 `countries.csv`만 남기라는 뜻으로 보인다. 하지만 끝에 슬래시가 붙은 첫 줄은 디렉터리 자체를 제외한다. git은 제외한 디렉터리 안으로 내려가지 않으므로, 두 번째 줄이 맞춰 볼 파일을 만날 일이 없다.

규칙은 문법에 맞고 순서도 맞다. 다만 적용될 기회가 없을 뿐이다.

## 디렉터리 대신 내용을 제외한다

그렇다면 폴더는 열어 두고 그 안의 내용만 제외하면 된다. 별표 두 개를 덧붙인다.

```gitignore
**/fixtures/**
!**/fixtures/countries.csv
```

두 설정의 차이는 임시 저장소에서 바로 확인할 수 있다. 아래 스크립트는 그대로 복사해 실행해도 된다.

```bash
cd "$(mktemp -d)" && git init -q
mkdir -p app/fixtures
touch app/fixtures/countries.csv app/fixtures/dump.csv

printf '%s\n' '**/fixtures/' '!**/fixtures/countries.csv' > .gitignore
git add --dry-run app/fixtures/countries.csv   # 거부된다

printf '%s\n' '**/fixtures/**' '!**/fixtures/countries.csv' > .gitignore
git add --dry-run app/fixtures/countries.csv   # add 'app/fixtures/countries.csv'
```

바뀐 것은 첫 줄의 끝부분뿐인데 결과가 갈린다. 두 번째 설정에서도 `dump.csv`는 여전히 제외된다.

되살릴 파일이 더 깊은 폴더에 있을 때도 원리는 같다. `**/fixtures/**`는 하위 폴더까지 제외하므로, 중간 폴더도 예외로 열어야 git이 그 안까지 내려간다.

```gitignore
**/fixtures/**
!**/fixtures/common/
!**/fixtures/common/countries.csv
```

## check-ignore -v의 종료 코드는 판정이 아니다

규칙을 고쳤으면 확인할 차례다. 이때 `git check-ignore -v`를 스크립트에 넣고 종료 코드로 판정하면 한 번 더 속는다. `-v`는 어떤 규칙에 걸렸는지 보여 주는 옵션이라, 느낌표 규칙에 걸려도 0을 돌려준다.

```text
$ git check-ignore -v app/fixtures/countries.csv; echo $?
.gitignore:2:!**/fixtures/countries.csv	app/fixtures/countries.csv
0
```

종료 코드만 보면 무시된 파일 같지만, 출력에는 예외 규칙이 찍혀 있다. 이 파일은 추적할 수 있는 상태다. git 2.43에서 같은 파일로 재 보니 `-v`를 뺐을 때는 1이 나왔다. 옵션 하나로 종료 코드의 뜻이 달라지는 셈이다.

그래서 `-v`는 원인을 찾을 때만 쓴다. 판정은 실제로 추가되는지를 묻는 `git add --dry-run`이 맡는 편이 확실하다. 폴더 전체를 훑고 싶다면 `git status --porcelain --ignored`를 쓴다. 무시된 항목은 앞에 `!!`가 붙는다.

지금 쓰는 저장소의 `.gitignore`에서 느낌표로 시작하는 줄을 찾아, 그 파일마다 `git add --dry-run`을 한 번씩 실행해 본다. 거부되는 파일이 있다면 위쪽 줄이 슬래시로 끝나는지부터 보면 된다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
