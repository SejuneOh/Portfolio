---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Neovim C# LSP를 roslyn.nvim으로 교체"
notion_slug: neovim-csharp-roslyn-nvim-setup
notion_date: 2026-12-22
notion_category: Dev Tools
notion_tags: Neovim, C#, Roslyn, LSP, lazy.nvim
notion_summary: Neovim의 C# LSP를 omnisharp에서 roslyn.nvim으로 옮길 때 걸리는 지점을 정리한다. Mason 레지스트리 추가, 동작 옵션과 LSP 설정의 분리, omnisharp 잔재 제거, 그리고 lazy.nvim 지연 로딩 때문에 키맵이 등록되지 않는 함정까지.
notion_published: false
source_notes:
  - knowledge/nvim-plugin.md
source_hash: 4f42ac4fc9ed
generated_at: 2026-12-22T04:12:12Z
---

**C# LSP를 바꾸는 일은 플러그인 한 줄보다 그 주변을 치우는 일에 가깝다.** Neovim에서 C#을 쓰며 omnisharp의 인덱싱이 답답했다면 `roslyn.nvim`이 대안이다. Visual Studio Code의 C# 확장이 쓰는 것과 같은 Roslyn 언어 서버를 붙인다. omnisharp보다 인덱싱이 빠르고 정확하다는 점이 교체 이유였다. 다만 설치에서 한 번, 설정에서 한 번, 키맵에서 또 한 번 걸렸다.

## Mason에서 roslyn이 보이지 않는다

`:MasonInstall roslyn`을 실행해도 패키지를 찾지 못한다면 레지스트리 문제다. `roslyn` 패키지는 Mason 기본 레지스트리에 없어서 커스텀 레지스트리를 더해야 한다. 기본 레지스트리에서는 `roslyn-language-server`라는 이름으로 받을 수 있지만, 플러그인 README는 더 최신 버전을 받으려면 커스텀 레지스트리를 쓰라고 권한다.

```lua
-- lua/plugins/mason.lua
local sources = { "mason-org/mason-registry", "Crashdummyy/mason-registry" }

return {
  "mason-org/mason.nvim",
  opts = {
    registries = vim.tbl_map(function(repo) return "github:" .. repo end, sources),
  },
}
```

저장소 이름도 헷갈리기 쉽다. 예전 글에는 `seblj/roslyn.nvim`으로 적힌 경우가 있는데 지금 이름은 `seblyng/roslyn.nvim`이다. lazy.nvim이 플러그인을 못 찾는다고 하면 이름부터 본다. README가 요구하는 Neovim 버전도 확인한다. 2026년 12월 기준으로는 0.12 이상이다.

## 설정할 곳이 둘로 나뉜다

설치가 끝나면 옵션을 어디에 적을지가 문제다. 플러그인의 `opts`는 솔루션 탐색 같은 플러그인 동작을 맡고, 언어 서버에 넘길 설정은 `vim.lsp.config("roslyn", ...)`에 따로 적는다. 둘은 받는 쪽이 다르니 섞어 적지 않는다.

```lua
-- lua/plugins/roslyn.lua
return {
  "seblyng/roslyn.nvim",
  ft = "cs",
  opts = { broad_search = true },
  init = function()
    vim.lsp.config("roslyn", {
      settings = {
        ["csharp|inlay_hints"] = {
          csharp_enable_inlay_hints_for_implicit_variable_types = true,
        },
      },
      on_attach = function(_, buf)
        vim.lsp.inlay_hint.enable(true, { bufnr = buf })
      end,
    })
  end,
}
```

서버 쪽 설정만 켜면 화면에는 아무것도 나오지 않는다. 인레이 힌트는 `vim.lsp.inlay_hint.enable`까지 불러야 보인다. 솔루션 파일이 여러 개인 저장소에서는 `:Roslyn target`으로 대상을 고른다.

## omnisharp는 세 군데에서 지운다

새 서버가 붙었다고 끝난 게 아니다. 옛 설정이 남아 있으면 정리가 덜 된 것이다. 서버별 설정 파일인 `lsp/omnisharp.lua`, `vim.lsp.enable`에 넘기는 목록, Mason의 `ensure_installed` 목록에서 각각 지운다.

반대로 `roslyn`을 `vim.lsp.enable` 목록에 넣을 필요는 없다. 활성화는 플러그인이 알아서 한다.

## 키맵이 등록되지 않는 이유

C# 환경을 갖추다 보면 `easy-dotnet.nvim`처럼 dotnet CLI를 감싸는 플러그인도 들이게 된다. 여기서 빌드 키를 눌러도 반응이 없었다. `:verbose map <leader>nb` 결과도 비어 있었다.

원인은 지연 로딩이었다. `ft`나 `cmd`만 걸어 두면 그 조건이 올 때까지 플러그인이 로드되지 않고, `config` 함수 안의 `vim.keymap.set`도 실행되지 않는다. 키를 눌러야 플러그인이 필요해지는데, 플러그인이 떠야 키가 생기는 셈이다. lazy.nvim의 `keys`로 옮기면 풀린다.

```lua
-- lua/plugins/dotnet.lua
return {
  "GustavEikaas/easy-dotnet.nvim",
  dependencies = { "nvim-lua/plenary.nvim", "folke/snacks.nvim" },
  opts = {},
  keys = {
    { "<leader>nb", "<cmd>Dotnet build<cr>", desc = "dotnet build" },
    { "<leader>nt", "<cmd>Dotnet test<cr>", desc = "dotnet test" },
  },
}
```

`keys`에 적은 키맵은 먼저 등록되고, 처음 누를 때 플러그인이 로드된다.

지금 Neovim 설정 폴더에서 `omnisharp`를 검색해, 남아 있는 줄이 몇 개인지부터 확인한다.

## 참고

- [roslyn.nvim README](https://github.com/seblyng/roslyn.nvim)
- [easy-dotnet.nvim README](https://github.com/GustavEikaas/easy-dotnet.nvim)

이 글은 AI가 사실을 기반으로 작성한 글입니다.
