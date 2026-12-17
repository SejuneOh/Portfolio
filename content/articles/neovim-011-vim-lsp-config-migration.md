---
tags:
  - type/blog-post
  - status/needs-review
notion_title: "Neovim 0.11 vim.lsp.config 이관"
notion_slug: neovim-011-vim-lsp-config-migration
notion_date: 2026-12-17
notion_category: Dev Tools
notion_tags: Neovim, LSP, Lua, nvim-lspconfig
notion_summary: Neovim 0.11부터 LSP 설정은 require('lspconfig').X.setup{} 대신 core의 vim.lsp.config와 vim.lsp.enable로 한다. on_attach를 LspAttach autocmd로 옮기고, 서버가 지원하는 메서드만 키맵으로 거는 방법과 nvim-lspconfig가 여전히 필요한 이유.
notion_published: false
source_notes:
  - knowledge/nvim-update-and-lua-key-mapping.md
source_hash: 510fb8ffab56
generated_at: 2026-12-17T04:11:37Z
---

**Neovim 0.11에서 LSP 설정은 플러그인이 아니라 core의 일이 됐다.** 업데이트 후 `require('lspconfig').lua_ls.setup{}` 쪽에서 deprecated 경고가 뜨기 시작했다면 그 신호다. 서버마다 `setup`을 부르고 `capabilities`와 `on_attach`를 매번 넘기던 방식 대신, 이제 `vim.lsp.config()`로 설정하고 `vim.lsp.enable()`로 켠다.

## 설정과 활성화가 나뉘었다

예전에는 `setup{}` 한 번에 설정과 활성화가 함께 일어났다. 0.11에서는 둘이 분리되고, 모든 서버에 공통인 값은 `'*'`라는 이름으로 한 번만 적는다. 자동완성 플러그인의 capabilities를 서버마다 반복해서 넘기던 코드가 여기서 사라진다.

```lua
-- lua/config/lsp.lua
vim.lsp.config("*", {
  capabilities = vim.lsp.protocol.make_client_capabilities(),
})

vim.lsp.config("gopls", {
  settings = { gopls = { gofumpt = true } },
})

vim.lsp.enable({ "gopls", "rust_analyzer" })
```

서버별 설정은 파일로 뺄 수도 있다. `vim.lsp.enable('X')`를 부르면 Neovim이 `runtimepath` 안의 `lsp/X.lua`를 찾아 자동으로 읽는다. 병합 순서는 `'*'` 공통값, nvim-lspconfig가 제공하는 `lsp/X.lua`, 사용자의 `~/.config/nvim/lsp/X.lua`, 마지막으로 명시적인 `vim.lsp.config('X', ...)` 호출이다. 그래서 커스텀이 있는 서버만 `lsp/` 아래에 파일을 두면 된다.

## on_attach는 LspAttach로 간다

설정이 분리되면서 `on_attach` 콜백을 넘길 자리도 사라졌다. 대신 권장되는 것이 `LspAttach` autocmd다. 클라이언트가 버퍼에 붙을 때마다 한 번 호출되고, `args.data.client_id`로 어떤 서버인지 알 수 있다.

여기서 한 가지를 같이 챙기면 좋다. 모든 서버가 모든 메서드를 구현하지는 않는다. 소스노트 기준으로 `ts_ls`, `pyright`, `lua_ls`는 `textDocument/declaration`을 지원하지 않고 `clangd`, `gopls`는 지원한다. 지원 여부를 보지 않고 `gD`를 걸면 "method not supported" 에러를 만난다.

```lua
local grp = vim.api.nvim_create_augroup("my_lsp_keys", { clear = true })

vim.api.nvim_create_autocmd("LspAttach", {
  group = grp,
  callback = function(ev)
    local c = vim.lsp.get_client_by_id(ev.data.client_id)
    if c == nil then return end

    local bind = function(capability, key, fn)
      if c:supports_method(capability) then
        vim.keymap.set("n", key, fn, { buffer = ev.buf, desc = capability })
      end
    end

    bind("textDocument/implementation", "gI", vim.lsp.buf.implementation)
    bind("textDocument/declaration", "gD", vim.lsp.buf.declaration)
    bind("textDocument/typeDefinition", "gy", vim.lsp.buf.type_definition)
  end,
})
```

`clear = true`로 만든 augroup은 설정 파일을 `:source`로 다시 읽어도 autocmd가 중복 등록되지 않게 막는다. `client:supports_method`는 콜론 호출이다. 0.11에서는 점 호출보다 이쪽이 권장된다. 미지원 서버에서는 `gD`가 아예 매핑되지 않으니 Vim 기본 동작으로 돌아간다.

참고로 0.11 core는 LSP 버퍼에 `K`(hover), `grn`(rename), `gra`(code action), `grr`(references), `gri`(implementation), `gO`(document symbols)를 기본으로 건다. 기존 매핑을 지우면 이 기본값을 그대로 쓸 수 있다.

## 진단 설정도 같이 바뀐다

`vim.diagnostic.goto_prev/next`는 `vim.diagnostic.jump({ count, float })`로 바뀌었다. 사인 아이콘을 `vim.fn.sign_define()` 루프로 등록하던 코드도 `vim.diagnostic.config({ signs = { text = {...} } })` 하나로 정리된다.

```lua
vim.diagnostic.config({
  severity_sort = true,
  signs = {
    text = {
      [vim.diagnostic.severity.ERROR] = "E",
      [vim.diagnostic.severity.WARN] = "W",
    },
  },
})

vim.keymap.set("n", "]e", function()
  vim.diagnostic.jump({ count = 1, float = true, severity = vim.diagnostic.severity.ERROR })
end)
```

## nvim-lspconfig는 지우지 않는다

deprecated 된 것은 `require('lspconfig')`라는 설정 프레임워크이지 플러그인 자체가 아니다. 서버별 기본값(cmd, filetypes, root_dir)은 여전히 nvim-lspconfig가 `lsp/<server>.lua`로 제공한다. `:LspRestart` 명령도 이 플러그인에서 온다. 플러그인을 지우면 서버가 붙지 않거나 이 명령이 사라진다.

업데이트 직후 `vim.tbl_flatten` deprecation 경고가 뜨기도 하는데, 스택 트레이스가 `~/.local/share/nvim/lazy/<plugin>/` 아래를 가리키면 사용자 설정이 아니라 플러그인 쪽 문제다. 소스를 직접 고치지 말고 `:Lazy update <plugin>`으로 갱신한다. 직접 쓰는 코드라면 `vim.iter(t):flatten():totable()`로 바꾼다.

지금 설정에서 `require("lspconfig")`를 검색해, 그 자리를 `vim.lsp.config`와 `vim.lsp.enable` 두 줄로 바꿀 수 있는 서버부터 하나 옮겨 본다.

## 참고

- [Neovim 0.11 News](https://neovim.io/doc/user/news-0.11.html)
- [vim.lsp.config docs](https://neovim.io/doc/user/lsp.html#vim.lsp.config())

이 글은 AI가 사실을 기반으로 작성한 글입니다.
