export type textContent = {
  format: "markdown"
  text: string
}

export type videoContent = {
  title: string
  url: string
  duration: number
  description: string
  caption: string
  autoPlay: boolean
}

export type faqContent = {
  question: string
  answer: string
}

export type listContent = {
  ordered: boolean
  items: string[]
}

export type imageContent = {
  url: string
  alt: string
  caption: string
}

export type ContentBlock = {
  id: number
  sectionId: number | null
  type: "text" | "image" | "video" | "list" | "FAQ"
  contentType: "header" | "description" | "subtitle"
  content: textContent | imageContent | videoContent | listContent | faqContent
  position: number
}

export const contentBlocks: ContentBlock[] = [
  {
    id: 1,
    sectionId: 1,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Overview",
    },
    position: 2,
  },
  {
    id: 2,
    sectionId: 1,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the overview capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 3,
    sectionId: 2,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Getting Started",
    },
    position: 2,
  },
  {
    id: 4,
    sectionId: 2,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the getting started capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 5,
    sectionId: 3,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 6,
    sectionId: 3,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "How It Works",
    },
    position: 2,
  },
  {
    id: 7,
    sectionId: 3,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the how it works capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 8,
    sectionId: 4,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 9,
    sectionId: 4,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Plans & Pricing",
    },
    position: 2,
  },
  {
    id: 10,
    sectionId: 4,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the plans and pricing capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 11,
    sectionId: 5,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 12,
    sectionId: 5,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Platform Walkthrough",
    },
    position: 2,
  },
  {
    id: 13,
    sectionId: 5,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the platform walkthrough capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 14,
    sectionId: 6,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 15,
    sectionId: 6,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Automation",
    },
    position: 2,
  },
  {
    id: 16,
    sectionId: 6,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the automation capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 17,
    sectionId: 7,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 18,
    sectionId: 7,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Content",
    },
    position: 2,
  },
  {
    id: 19,
    sectionId: 7,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the content capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 20,
    sectionId: 8,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 21,
    sectionId: 8,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Outreach",
    },
    position: 2,
  },
  {
    id: 22,
    sectionId: 8,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the outreach capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 23,
    sectionId: 9,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Platform Essentials",
    },
    position: 1,
  },
  {
    id: 24,
    sectionId: 9,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Insights",
    },
    position: 2,
  },
  {
    id: 25,
    sectionId: 9,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the insights capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 26,
    sectionId: 10,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Automation",
    },
    position: 1,
  },
  {
    id: 27,
    sectionId: 10,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "AI Agents",
    },
    position: 2,
  },
  {
    id: 28,
    sectionId: 10,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the AI agents capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 29,
    sectionId: 11,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Automation",
    },
    position: 1,
  },
  {
    id: 30,
    sectionId: 11,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Agent Swarms",
    },
    position: 2,
  },
  {
    id: 31,
    sectionId: 11,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the agent swarms capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 32,
    sectionId: 12,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Automation",
    },
    position: 1,
  },
  {
    id: 33,
    sectionId: 12,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Templates",
    },
    position: 2,
  },
  {
    id: 34,
    sectionId: 12,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the templates capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 35,
    sectionId: 13,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Content",
    },
    position: 1,
  },
  {
    id: 36,
    sectionId: 13,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Post Approval",
    },
    position: 2,
  },
  {
    id: 37,
    sectionId: 13,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the post approval capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 38,
    sectionId: 14,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Content",
    },
    position: 1,
  },
  {
    id: 39,
    sectionId: 14,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Brand Cloning",
    },
    position: 2,
  },
  {
    id: 40,
    sectionId: 14,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the brand cloning capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 41,
    sectionId: 15,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Outreach",
    },
    position: 1,
  },
  {
    id: 42,
    sectionId: 15,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Call Services",
    },
    position: 2,
  },
  {
    id: 43,
    sectionId: 15,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the call services capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 44,
    sectionId: 16,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Outreach",
    },
    position: 1,
  },
  {
    id: 45,
    sectionId: 16,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Mirror Competitors",
    },
    position: 2,
  },
  {
    id: 46,
    sectionId: 16,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the mirror competitors capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 47,
    sectionId: 17,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Insights",
    },
    position: 1,
  },
  {
    id: 48,
    sectionId: 17,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Research",
    },
    position: 2,
  },
  {
    id: 49,
    sectionId: 17,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the research capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 50,
    sectionId: 18,
    type: "text",
    contentType: "subtitle",
    content: {
      format: "markdown",
      text: "Insights",
    },
    position: 1,
  },
  {
    id: 51,
    sectionId: 18,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Analytics",
    },
    position: 2,
  },
  {
    id: 52,
    sectionId: 18,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "Learn about the analytics capabilities of our platform.",
    },
    position: 3,
  },
  {
    id: 53,
    sectionId: 20,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Testing",
    },
    position: 2,
  },
  {
    id: 54,
    sectionId: 20,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "This is a test description.",
    },
    position: 3,
  },
  {
    id: 55,
    sectionId: 21,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Testing",
    },
    position: 2,
  },
  {
    id: 56,
    sectionId: 21,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "This is a test description.",
    },
    position: 3,
  },
  {
    id: 57,
    sectionId: 23,
    type: "text",
    contentType: "header",
    content: {
      format: "markdown",
      text: "Testing",
    },
    position: 2,
  },
  {
    id: 58,
    sectionId: 23,
    type: "text",
    contentType: "description",
    content: {
      format: "markdown",
      text: "This is a test description.",
    },
    position: 3,
  },
]
