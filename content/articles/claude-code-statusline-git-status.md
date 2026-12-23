---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Claude Code statusline에 git 상태 표시"
notion_slug: claude-code-statusline-git-status
notion_date: 2026-12-23
notion_category: DevTools
notion_tags: Claude Code, statusline, Git, Python
notion_summary: Claude Code의 statusline은 stdin으로 받은 JSON을 가공해 한 줄을 출력하는 외부 명령이다. 이 구조에 맞춰 브랜치와 git 변경량을 보여 주는 Python 스크립트를 만들고, 0인 값 숨기기, 느린 조회의 캐시, 환경변수가 전달되지 않는 함정을 정리한다.
notion_published: false
source_notes:
  - knowledge/claude-statusline.md
source_hash: e82820964113
generated_at: 2026-12-23T04:12:14Z
---

**statusline은 설정 화면이 아니라 작은 프로그램이다.** 에이전트에게 작업을 맡겨 두면 지금 어느 브랜치에 있는지, 변경이 얼마나 쌓였는지 놓치기 쉽다. 그때마다 `git status`를 따로 치는 대신 화면 아래 한 줄에 띄워 둘 수 있다.

## JSON을 받아 한 줄을 출력한다

Claude Code는 `~/.claude/settings.json`에 적은 명령을 실행하면서 세션 정보를 JSON으로 stdin에 넣어 준다. 명령이 stdout으로 내보낸 줄은 그대로 화면에 나온다. ANSI 색상 코드도 쓸 수 있다.

```json
{
  "statusLine": {
    "type": "command",
    "command": "python3 ~/.claude/my_statusline.py"
  }
}
```

입력에는 모델 이름인 `model.display_name`, 작업 폴더인 `workspace.current_dir`, 세션 ID, 대화 기록 경로 등이 들어 있다. git 상태는 여기에 없으니 작업 폴더를 받아 직접 조회한다.

## git 명령 세 개로 충분하다

아래 스크립트를 `~/.claude/my_statusline.py`로 저장하면 된다. 표준 라이브러리만 쓴다.

```python
import json
import subprocess
import sys


def git(folder, *args):
    done = subprocess.run(
        ["git", "--no-optional-locks", "-C", folder, *args],
        capture_output=True, text=True,
    )
    return done.stdout if done.returncode == 0 else ""


def summarize(folder):
    marks = []

    # 예: " 2 files changed, 42 insertions(+), 10 deletions(-)"
    for part in git(folder, "diff", "--shortstat").split(","):
        if "insertion" in part:
            marks.append("+" + part.split()[0])
        elif "deletion" in part:
            marks.append("-" + part.split()[0])

    # 왼쪽은 upstream에만, 오른쪽은 HEAD에만 있는 커밋 수
    counts = git(folder, "rev-list", "--left-right", "--count",
                 "@{upstream}...HEAD").split()
    if len(counts) == 2:
        behind, ahead = map(int, counts)
        if ahead:
            marks.append(f"ahead {ahead}")
        if behind:
            marks.append(f"behind {behind}")

    rows = git(folder, "status", "--porcelain").splitlines()
    untracked = sum(row.startswith("??") for row in rows)
    if untracked:
        marks.append(f"?{untracked}")

    return " ".join(marks)


session = json.load(sys.stdin)
folder = session["workspace"]["current_dir"]
branch = git(folder, "branch", "--show-current").strip()
fields = [folder, branch, summarize(folder), session["model"]["display_name"]]
print(" | ".join(field for field in fields if field))
```

`--no-optional-locks`는 빼지 않는 편이 좋다. `git status`는 인덱스를 갱신해 저장하려고 잠금을 잡을 수 있는데, 뒤에서 자주 도는 스크립트가 그러면 같은 저장소에서 실행 중인 다른 git 명령과 부딪힌다. git 공식 문서도 백그라운드에서 `status`를 돌릴 때 이 옵션을 고려하라고 안내한다.

upstream이 없는 브랜치에서는 `rev-list`가 실패한다. 이때 빈 문자열을 돌려주므로 앞섬과 뒤처짐 표시만 빠지고 나머지는 그대로 나온다.

## 0은 보여 주지 않는다

정보를 붙이다 보면 줄이 금세 길어져 좁은 터미널에서 줄바꿈이 생긴다. 그래서 값이 0인 항목은 아예 출력하지 않는다. 깨끗한 저장소에서는 폴더와 브랜치, 모델만 남고, 무언가 달라졌을 때만 줄이 길어진다. 표시가 생겼다는 사실 자체가 신호가 되는 셈이다.

외부 API처럼 느린 조회를 더하고 싶다면 화면을 그릴 때마다 호출하지 않는다. 결과를 파일에 저장해 두고, 유효 시간이 지났으면 옛 값을 먼저 보여 주면서 뒤에서 새 값을 받는다. 잠금 파일로 동시 호출도 막는다. 첫 실행만 응답을 기다리면 된다.

## 환경변수가 닿지 않을 때

스크립트 설정을 `.zshrc`의 `export`에 두면 값이 전달되지 않을 때가 있다. Claude Code를 어디서 어떻게 시작했는지에 따라 물려받는 환경이 다르기 때문이다. GUI 아이콘으로 띄웠거나, 백그라운드 세션이 예전 환경을 붙들고 있는 경우가 그렇다. 필요한 값은 `settings.json`의 `env` 블록에 적어 둔다.

등록하기 전에 터미널에서 먼저 돌려 본다. 아래 명령을 git 저장소 안에서 실행해 한 줄이 제대로 나오는지 확인한다.

```bash
echo "{\"workspace\":{\"current_dir\":\"$PWD\"},\"model\":{\"display_name\":\"test\"}}" \
  | python3 ~/.claude/my_statusline.py
```

## 참고

- [git-status 문서 원본 (Git 공식 저장소)](https://github.com/git/git/blob/master/Documentation/git-status.adoc)

이 글은 AI가 사실을 기반으로 작성한 글입니다.
