#!/usr/bin/env node
// Notion Blog DB 의 글 목록(비공개 초안 포함)을 JSON 으로 출력한다.
// 초안 주제를 고를 때 이미 있는 글과 겹치는지 비교하는 데 쓴다.
//
// 사용: node automation/list-notion-posts.mjs > posts.json
// 필요한 환경변수: NOTION_TOKEN, NOTION_BLOG_DB

const TOKEN = process.env.NOTION_TOKEN
const BLOG_DB = process.env.NOTION_BLOG_DB

const headers = {
  accept: "application/json",
  "Notion-Version": "2022-06-28",
  "content-type": "application/json",
  Authorization: `Bearer ${TOKEN}`,
}

const plain = (arr) => (arr || []).map((t) => t.plain_text ?? t.text?.content ?? "").join("")

async function main() {
  if (!TOKEN || !BLOG_DB) {
    console.error("✖ NOTION_TOKEN / NOTION_BLOG_DB 환경변수가 필요합니다.")
    process.exit(1)
  }
  const posts = []
  let cursor
  do {
    const res = await fetch(`https://api.notion.com/v1/databases/${BLOG_DB}/query`, {
      method: "POST",
      headers,
      body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) }),
    })
    if (!res.ok) {
      console.error(`✖ 조회 실패 (${res.status}): ${(await res.text()).slice(0, 300)}`)
      process.exit(1)
    }
    const json = await res.json()
    for (const page of json.results || []) {
      const p = page.properties || {}
      posts.push({
        slug: plain(p.Slug?.rich_text),
        title: plain(p.Title?.title),
        summary: plain(p.Summary?.rich_text),
        published: Boolean(p.Published?.checkbox),
      })
    }
    cursor = json.has_more ? json.next_cursor : undefined
  } while (cursor)
  process.stdout.write(JSON.stringify(posts.filter((x) => x.slug || x.title), null, 2) + "\n")
}

main().catch((e) => {
  console.error("치명적 오류:", e)
  process.exit(1)
})
