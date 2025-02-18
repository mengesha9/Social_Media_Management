export type Page = {
  id: number
  title: string
  slug: string
  position: number
  published: boolean
  createdAt: Date
  updatedAt: Date
}

export const pages: Page[] = [
  {
    id: 1,
    title: "Overview",
    slug: "overview",
    position: 1,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 2,
    title: "Getting Started",
    slug: "getting-started",
    position: 2,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 3,
    title: "How It Works",
    slug: "how-it-works",
    position: 3,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 4,
    title: "Plans & Pricing",
    slug: "plans-and-pricing",
    position: 4,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 5,
    title: "Platform Walkthrough",
    slug: "platform-walkthrough",
    position: 5,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 6,
    title: "Automation",
    slug: "automation",
    position: 6,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 7,
    title: "Content",
    slug: "content",
    position: 7,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 8,
    title: "Outreach",
    slug: "outreach",
    position: 8,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 9,
    title: "Insights",
    slug: "insights",
    position: 9,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
]
