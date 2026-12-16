import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { readingMinutes, type Post } from "../../../../lib/posts"
import { getPosts, getPost } from "../../../../lib/postsData"
import { fmtDay } from "../../../../lib/date"
import ChapterBar from "../../../../components/blog/chapterBar"
import PostBody from "../../../../components/postBody"
import JsonLd from "../../../../components/jsonLd"
import CropMarks from "../../../../components/site/cropMarks"
import { SITE_URL, AUTHOR } from "../../../../lib/site"

// 이어서 읽기에 낼 개수. 2열이라 둘까지.
const RELATED_CAP = 2

export async function generateStaticParams() {
  const posts = await getPosts()
  return posts.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) return {}
  const url = `${SITE_URL}/writing/${post.slug}`
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description: post.summary,
      publishedTime: post.date || undefined,
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.summary,
    },
  }
}

/*
  이어서 읽기 — 같은 태그를 공유하는 글을 겹치는 태그가 많은 순으로 고른다.
  근거(겹친 태그)를 함께 낸다. 겹치는 태그가 없으면 추천이 아니라 나열이므로 넣지 않는다.
*/
function relatedTo(post: Post, all: Post[]) {
  return all
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({ post: p, shared: p.tags.filter((t) => post.tags.includes(t)) }))
    .filter((r) => r.shared.length > 0)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, RELATED_CAP)
}

// 장 막대에는 인라인 마크다운 기호를 뺀 글자만 낸다(`code`, **굵게**, [링크](주소))
function plain(md: string): string {
  return md
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim()
}

/*
  글 상세 (#286).

  [머리말 판]  글 목록으로 · 분류/날짜/분량 · 제목(Hahmlet) · TL;DR · 태그
  [장 막대]    소제목마다 한 칸, 위에 붙어 따라온다 — 예전 목차를 대신한다
  [본문]       680px. 데스크톱은 왼쪽 64px 을 비워 소제목 앞 `##` 가 걸릴 자리로 쓴다
  [끝]         끝 표시 · 글 정보(작성자·태그) · 이어서 읽기 · 이전/다음 글

  시안에 있던 검증 환경·연재·여백 노트·안내 상자는 넣지 않았다. 그 데이터가 Notion 에 없다 —
  없는 값을 그리는 것은 추측해 채우기다. 필드가 생기면 머리말 판과 본문 사이에 들어간다.
*/
export default async function PostDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const post = await getPost(slug)
  if (!post) notFound()

  const all = await getPosts()
  const related = relatedTo(post, all)

  // getPosts() 는 날짜 내림차순이다. 앞이 더 새 글이다.
  const idx = all.findIndex((p) => p.slug === post.slug)
  const newer = idx > 0 ? all[idx - 1] : undefined
  const older = idx >= 0 && idx + 1 < all.length ? all[idx + 1] : undefined

  const chapters = post.body
    .map((b, i) => (b.h ? { id: `h-${i}`, text: plain(b.h) } : null))
    .filter((c): c is { id: string; text: string } => c !== null)
  const minutes = readingMinutes(post)
  const url = `${SITE_URL}/writing/${post.slug}`

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.summary,
          datePublished: post.date || undefined,
          url,
          mainEntityOfPage: url,
          keywords: post.tags.join(", "),
          author: { "@type": "Person", name: AUTHOR.name, url: SITE_URL },
        }}
      />

      <article>
        <header className="paper border border-line px-5 py-7 md:px-10 md:py-10">
          <CropMarks />
          <Link href="/writing" className="text-[14px] text-muted transition-colors hover:text-ink">
            ← 글 목록으로
          </Link>

          <p className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 font-[family-name:var(--font-jbmono)] text-[13px] text-muted">
            {/* 분류·제목은 Notion 자유 문자열이다 — 긴 토큰을 끊는다 (#214) */}
            {post.category && (
              <span className="font-semibold text-accent [overflow-wrap:anywhere]">{post.category}</span>
            )}
            {post.date && <time dateTime={post.date}>{fmtDay(post.date)}</time>}
            <span>{minutes}분 분량</span>
          </p>

          <h1 className="mt-3 max-w-[820px] break-words font-title text-[32px] font-semibold leading-[1.22] tracking-[-0.035em] text-ink md:text-[46px]">
            {post.title}
          </h1>

          {/*
            TL;DR — 글 자체의 요약(summary)을 쓴다. Notion 에서 따로 적는 필드라 본문 첫 문단을
            자른 것이 아니다. 비어 있으면 상자를 내지 않는다.
          */}
          {post.summary && (
            <div className="mt-6 max-w-[760px] rounded-[10px] bg-[color:var(--accent-soft)] px-5 py-4">
              <p className="font-[family-name:var(--font-jbmono)] text-[12px] font-semibold text-accent">
                TL;DR
              </p>
              <p className="mt-1 break-words text-[16px] leading-[1.7] text-ink md:text-[17px]">
                {post.summary}
              </p>
            </div>
          )}

          {post.tags.length > 0 && (
            <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 font-[family-name:var(--font-jbmono)] text-[13px] text-muted">
              {post.tags.map((t) => (
                <span key={t} className="[overflow-wrap:anywhere]">
                  #{t}
                </span>
              ))}
            </p>
          )}
        </header>

        <ChapterBar chapters={chapters} endId="post-end" />

        <div className="pt-4 md:pl-16">
          <div className="max-w-[680px]">
            <PostBody blocks={post.body} variant="post" />
          </div>

          <div id="post-end" className="mt-16 max-w-[912px]">
            <p
              aria-hidden
              className="flex items-center gap-3.5 font-[family-name:var(--font-jbmono)] text-[12px] text-muted"
            >
              <span className="h-px flex-1 bg-[color:var(--control-border)]" />끝
              <span className="h-px flex-1 bg-[color:var(--control-border)]" />
            </p>

            {/* 글 정보 — 작성자와 태그. 실명 대신 June(#286) */}
            <section
              aria-label="글 정보"
              className="mt-4 grid gap-x-8 border-t-[3px] border-double border-ink md:grid-cols-2"
            >
              <div className="border-b border-line py-5">
                <p className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">작성자</p>
                <p className="mt-2 font-title text-[18px] font-semibold text-ink">{AUTHOR.name}</p>
                <p className="mt-1 text-[14px] leading-[1.6] text-muted">
                  C#/.NET 백엔드 개발자. 메시징 백엔드를 설계부터 운영까지 맡고 있습니다.
                </p>
                <p className="mt-3 flex flex-wrap gap-4 text-[14px] font-semibold">
                  <Link href="/about" className="text-accent hover:underline">
                    소개
                  </Link>
                  <Link href="/work" className="text-accent hover:underline">
                    프로젝트
                  </Link>
                  <a href="/feed.xml" className="text-accent hover:underline">
                    RSS
                  </a>
                </p>
              </div>
              <div className="border-b border-line py-5">
                <p className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">태그</p>
                {post.tags.length > 0 ? (
                  <p className="mt-3 flex flex-wrap gap-2">
                    {post.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full border border-control px-3 py-1 font-[family-name:var(--font-jbmono)] text-[13px] text-ink [overflow-wrap:anywhere]"
                      >
                        #{t}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="mt-2 text-[14px] text-muted">태그가 없습니다.</p>
                )}
              </div>
            </section>

            {related.length > 0 && (
              <section aria-label="이어서 읽기" className="mt-10">
                <p className="font-[family-name:var(--font-jbmono)] text-[12px] text-muted">이어서 읽기</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {related.map(({ post: r, shared }) => (
                    <Link
                      key={r.slug}
                      href={`/writing/${r.slug}`}
                      className="group rounded-[10px] border border-line p-5 transition-colors hover:bg-surface"
                    >
                      <span className="block font-[family-name:var(--font-jbmono)] text-[12px] text-muted">
                        같은 태그 · {shared.slice(0, 2).map((t) => `#${t}`).join(" ")}
                      </span>
                      <span className="mt-2 block break-words text-[15px] font-semibold leading-snug text-ink underline-offset-4 group-hover:underline">
                        {r.title}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(older || newer) && (
              <nav aria-label="이전 글과 다음 글" className="mt-8 grid gap-3 sm:grid-cols-2">
                {older ? (
                  <Link
                    href={`/writing/${older.slug}`}
                    className="rounded-[10px] bg-surface px-[18px] py-4 transition-colors hover:bg-surface-hover"
                  >
                    <span className="block font-[family-name:var(--font-jbmono)] text-[12px] text-muted">이전 글</span>
                    <span className="mt-1 block break-words text-[15px] font-semibold leading-[1.5] text-ink">
                      {older.title}
                    </span>
                  </Link>
                ) : (
                  <span aria-hidden className="hidden sm:block" />
                )}
                {newer && (
                  <Link
                    href={`/writing/${newer.slug}`}
                    className="rounded-[10px] bg-surface px-[18px] py-4 transition-colors hover:bg-surface-hover sm:text-right"
                  >
                    <span className="block font-[family-name:var(--font-jbmono)] text-[12px] text-muted">다음 글</span>
                    <span className="mt-1 block break-words text-[15px] font-semibold leading-[1.5] text-ink">
                      {newer.title}
                    </span>
                  </Link>
                )}
              </nav>
            )}
          </div>
        </div>
      </article>
    </>
  )
}
