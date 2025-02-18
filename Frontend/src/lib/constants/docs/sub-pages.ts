export type SubPage = {
  id: number
  pageId: number
  title: string
  slug: string
  position: number
  published: boolean
  createdAt: Date
  updatedAt: Date
}

export const subpages: SubPage[] = [
  {
    id: 1,
    pageId: 6,
    title: "AI Agents",
    slug: "ai-agents",
    position: 1,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 2,
    pageId: 6,
    title: "Agent Swarms",
    slug: "agent-swarms",
    position: 2,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 3,
    pageId: 7,
    title: "Templates",
    slug: "templates",
    position: 3,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 4,
    pageId: 7,
    title: "Post Approval",
    slug: "post-approval",
    position: 4,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 5,
    pageId: 7,
    title: "Brand Cloning",
    slug: "brand-cloning",
    position: 5,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 6,
    pageId: 8,
    title: "Call Services",
    slug: "call-services",
    position: 6,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 7,
    pageId: 8,
    title: "Mirror Competitors",
    slug: "mirror-competitors",
    position: 7,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 8,
    pageId: 9,
    title: "Research",
    slug: "research",
    position: 8,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: 9,
    pageId: 9,
    title: "Analytics",
    slug: "analytics",
    position: 9,
    published: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
]
