---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Neovim LSP 코드 탐색 키맵과 Telescope"
notion_slug: neovim-lsp-telescope-code-navigation-keymaps
notion_date: 2026-12-28
notion_category: Dev Tools
notion_tags: Neovim, LSP, Telescope, Lua
notion_summary: Neovim에서 함수의 사용처를 찾을 때 텍스트 검색부터 하면 이름만 같은 결과가 섞인다. 정의·참조·이름 변경은 LSP에, 문자열 검색은 Telescope live_grep에 맡기는 기준과 키맵 예제, 진단이 비어 보일 때 확인할 것을 정리한다.
notion_published: false
source_notes:
  - knowledge/neovim-lsp-coding-shortcuts.md
source_hash: df6ecef404fc
generated_at: 2026-12-28T04:12:09Z
---

**코드를 찾는 키는 외우는 순서보다 나누는 기준이 먼저다.** Neovim에서 함수 하나의 사용처를 찾으려고 프로젝트 전체를 텍스트로 검색하면, 주석과 문자열, 이름만 같은 다른 함수까지 한꺼번에 올라온다. 심볼을 찾는 일은 LSP에, 글자를 찾는 일은 텍스트 검색에 맡기면 키도 자연스럽게 둘로 갈린다.

## 심볼은 LSP에 묻는다

커서가 이미 심볼 위에 있다면 검색어를 입력할 필요가 없다. 언어 서버가 그 이름이 무엇을 가리키는지 알고 있기 때문이다. 내 설정에서는 정의와 참조처럼 후보가 여럿 나올 수 있는 이동을 Telescope 목록으로 열고, 나머지는 Neovim의 LSP 함수를 바로 부른다.

| 하고 싶은 일 | 키 | 맡는 쪽 |
|---|---|---|
| 정의로 이동 | `gd` | Telescope |
| 사용처 전부 보기 | `gR` | Telescope |
| 설명과 시그니처 보기 | `K` | LSP |
| 이름 일괄 변경 | `<leader>rn` | LSP |
| import 추가, 빠른 수정 | `<leader>ca` | LSP |
| 현재 줄 진단 보기 | `<leader>d` | 진단 |

아래는 이 구성을 옮긴 예제다. LSP가 붙은 버퍼에만 키를 걸기 때문에, 언어 서버가 없는 파일에서는 원래 키 동작이 그대로 남는다. `telescope.nvim`이 설치돼 있어야 한다.

```lua
local function map_code_keys(event)
  local telescope = require("telescope.builtin")
  local keys = {
    { "gd", telescope.lsp_definitions, "Definition list" },
    { "gR", telescope.lsp_references, "Reference list" },
    { "K", vim.lsp.buf.hover, "Hover docs" },
    { "<leader>rn", vim.lsp.buf.rename, "Rename symbol" },
    { "<leader>ca", vim.lsp.buf.code_action, "Code action" },
    { "<leader>d", vim.diagnostic.open_float, "Line diagnostics" },
  }

  for _, item in ipairs(keys) do
    vim.keymap.set("n", item[1], item[2], { buffer = event.buf, desc = item[3] })
  end
end

vim.api.nvim_create_autocmd("LspAttach", {
  group = vim.api.nvim_create_augroup("code_navigation", { clear = true }),
  callback = map_code_keys,
})
```

사용처를 훑을 때는 함수 이름에 커서를 두고 `gR`을 누른 뒤 목록에서 골라 `<CR>`로 들어간다. 이름을 바꿀 때도 찾아 바꾸기 대신 `<leader>rn`에서 새 이름만 입력한다.

## 글자는 Telescope로 찾는다

그럼 텍스트 검색은 언제 쓸까. 커서를 올려 둘 심볼이 아직 없을 때다. 화면에 찍힌 오류 문구나 설정 키처럼 언어 서버가 심볼로 다루지 않는 것도 여기에 속한다.

```lua
local telescope = require("telescope.builtin")

vim.keymap.set("n", "<leader>ff", telescope.find_files, { desc = "Find files" })
vim.keymap.set("n", "<leader>fs", telescope.live_grep, { desc = "Search text" })
vim.keymap.set("n", "<leader>fc", telescope.grep_string, { desc = "Search word under cursor" })
vim.keymap.set("n", "<leader>fb", telescope.buffers, { desc = "Open buffers" })
```

보통은 `<leader>fs`로 문구를 찾아 파일에 들어가고, 거기서부터 `gd`와 `gR`로 옮겨 다닌다. 텍스트 검색은 입구고, LSP는 그다음 길이다.

## 헷갈리기 쉬운 지점

`gd`를 Telescope에 연결하면 바로 점프하는 기본 함수와 느낌이 다르다. 후보가 하나여도 목록이 뜰 수 있다. [확인 필요: 후보가 하나일 때의 동작은 Telescope 버전과 옵션에 따라 다를 수 있음] 목록 없이 이동하고 싶다면 `gd`에 `vim.lsp.buf.definition`을 건다.

진단이 비어 있다고 코드가 깨끗한 것도 아니다. 진단은 언어 서버가 파일을 분석한 뒤에야 나온다. 큰 프로젝트를 처음 열었을 때는 잠깐 기다렸다가 다시 본다.

키가 기억나지 않을 때는 `which-key` 플러그인이 도움이 된다. Leader만 누르고 기다리면 이어서 누를 수 있는 키가 표시된다. 위 예제처럼 `desc`를 적어 두는 이유이기도 하다.

다음에 함수 사용처를 찾을 일이 생기면 텍스트 검색을 열기 전에 이름 위에서 `gR`을 먼저 눌러 본다.

이 글은 AI가 사실을 기반으로 작성한 글입니다.
