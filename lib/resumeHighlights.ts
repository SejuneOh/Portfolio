import data from "../content/resume/highlights.json"

export type ResumeHighlight = {
  id: string
  quarter: string
  title: string
  bullets: string[]
  status: "draft" | "approved"
  source?: string
}

const items = (data as { items: ResumeHighlight[] }).items

export function approvedHighlights(): ResumeHighlight[] {
  return items
    .filter((h) => h.status === "approved")
    .sort((a, b) => b.quarter.localeCompare(a.quarter))
}
