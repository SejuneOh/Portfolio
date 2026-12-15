/*
  관리자 블로그 화면의 요약 수치. 화면과 분리해 둔 순수 계산이라 오늘 날짜를 인자로 받는다.

  날짜는 Notion Date 속성의 `YYYY-MM-DD` 문자열을 그대로 쓴다. Date 로 바꾸면 서버의
  시간대에 따라 하루가 밀려 월 경계 글이 다른 달로 넘어간다.
*/

export interface StatPost {
  date: string
  category: string
  published: boolean
}

export interface MonthBucket {
  /** YYYY-MM */
  month: string
  total: number
  published: number
}

export interface BlogStats {
  total: number
  published: number
  drafts: number
  /** 발행된 글 중 가장 최근 날짜. 없으면 빈 문자열 */
  lastPublished: string
  /** lastPublished 로부터 오늘까지 지난 날 수. 발행 글이 없으면 null */
  daysSinceLast: number | null
  thisMonth: number
  /** 오래된 달부터 months 개 */
  monthly: MonthBucket[]
  /** 글 수가 많은 순. 카테고리가 비면 "미분류" */
  categories: { name: string; count: number }[]
}

const ym = (d: string) => d.slice(0, 7)

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number)
  const idx = y * 12 + (m - 1) + delta
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`
}

function dayNumber(d: string): number {
  const [y, m, day] = d.split("-").map(Number)
  return Date.UTC(y, m - 1, day) / 86_400_000
}

export function computeBlogStats(posts: StatPost[], today: string, months = 12): BlogStats {
  const dated = posts.filter((p) => /^\d{4}-\d{2}-\d{2}/.test(p.date))
  const published = posts.filter((p) => p.published)
  const lastPublished = published
    .map((p) => p.date)
    .filter(Boolean)
    .sort()
    .at(-1) ?? ""

  const current = ym(today)
  const monthly: MonthBucket[] = []
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftMonth(current, -i)
    const inMonth = dated.filter((p) => ym(p.date) === month)
    monthly.push({ month, total: inMonth.length, published: inMonth.filter((p) => p.published).length })
  }

  const byCategory = new Map<string, number>()
  for (const p of posts) {
    const name = p.category || "미분류"
    byCategory.set(name, (byCategory.get(name) ?? 0) + 1)
  }

  return {
    total: posts.length,
    published: published.length,
    drafts: posts.length - published.length,
    lastPublished,
    daysSinceLast: lastPublished ? Math.max(0, dayNumber(today) - dayNumber(lastPublished)) : null,
    thisMonth: dated.filter((p) => ym(p.date) === current).length,
    monthly,
    categories: [...byCategory.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  }
}
