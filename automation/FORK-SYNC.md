# Obsidian 미러 (사용 중단)

이 문서가 설명하던 미러 구성은 더 이상 쓰지 않는다.

## 계정 구분

- `SejuneOh` = 개인 계정. Obsidian vault 원본(`SejuneOh/Obsidian_claude`)과 이 저장소(`SejuneOh/Portfolio`)가 있다.
- `sejune-oh` = 회사 계정. 퇴사하면 삭제된다.

이전 판은 두 계정을 반대로 적고, 개인 원본을 회사 계정 fork 로 미러링해 자동화가 그 fork 를 읽게 했다.

## 지금 구성

article 자동화는 개인 계정 저장소를 직접 읽고 쓴다.

- 자료: `SejuneOh/Obsidian_claude` (읽기 전용)
- 초안·원장: `SejuneOh/Portfolio` 의 작업 브랜치

`SejuneOh/Obsidian_claude` 에 `mirror-to-personal.yml` 워크플로와 `MIRROR_TOKEN` secret 이 남아 있다면 지워도 된다.
