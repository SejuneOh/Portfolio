import type { Metadata } from "next"
import Link from "next/link"
import { getAdminPosts } from "../../../lib/postsData"
import { computeBlogStats } from "../../../lib/blogStats"
import BlogDashboard from "../../../components/admin/blogDashboard"
import BlogTable from "../../../components/admin/blogTable"

export const metadata: Metadata = {
  title: "블로그 관리",
  robots: { index: false, follow: false },
}
export const dynamic = "force-dynamic"

// 월 경계는 글의 Date(한국 기준으로 적는다)와 같은 달력으로 잘라야 한다.
function todayKst(): string {
  return new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
}

export default async function AdminBlog() {
  const posts = await getAdminPosts()
  const stats = computeBlogStats(posts, todayKst())

  return (
    <main className="mx-auto max-w-[1040px] px-6 py-16">
      <Link href="/admin" className="font-mono text-xs text-muted hover:text-fg">
        ← Admin
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-muted">Blog · Notion</p>
          <h1 className="mt-2 text-2xl font-semibold text-fg">블로그 관리</h1>
        </div>
        <Link
          href="/admin/blog/new"
          className="inline-flex h-10 items-center rounded-md bg-lime px-4 text-sm font-medium text-[color:var(--lime-ink)] transition-colors hover:bg-accent-hover"
        >
          + 새 글
        </Link>
      </div>

      <BlogDashboard stats={stats} />
      <BlogTable posts={posts} />
    </main>
  )
}
