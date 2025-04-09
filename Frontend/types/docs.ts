// Section Content
export type SectionContent = {
  id: number
  type: BlockType
  slug?: string
  sectionContent: ContentBlock[]
  sections: SectionContent[]
}

export type PageContent = {
  sections: SectionContent[]
}

// Pages
export type Page = {
  id: number
  title: string
  slug: string
  position: number
  published: boolean
  createdAt: Date
  updatedAt: Date
  category: string | null
  icon: string | null
}

// Sub Pages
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

// Section Blocks
export type BlockType =
  | "heading"
  | "card"
  | "block"
  | "content"
  | "grid"
  | "positive-message"
  | "info-message"
  | "pricing"

export type SectionBlock = {
  id: number
  pageId: number | null
  subpageId: number | null
  sectionId: number | null
  order: number
  type: BlockType
  slug?: string
}

// Content Blocks
export type textContent = {
  format: "markdown" | "html"
  text: string
  slug?: string
  cards?: PricingCardData[]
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

export type listItem = {
  label?: string
  content: string
}

export type listContent = {
  ordered: boolean
  items: (listItem | listItem[])[]
}

export type iconContent = {
  iconName: string
}

export type imageContent = {
  url: string
  alt: string
  caption: string
  width: number
  height: number
}

export type PricingCardData = {
  title: string
  price: string
  period?: string
  features: string[]
  isPopular?: boolean
  ctaText?: string
  ctaLink?: string
}

export type ContentType =
  | "header-1"
  | "header-2"
  | "header-3"
  | "header-4"
  | "paragraph"
  | "subtitle"
  | "list"
  | "image"
  | "video"
  | "icon"
  | "FAQ"
  | "pricing-cards"
  | "faq"

export type ContentBlock = {
  id: number
  sectionId: number | null
  type: "text" | "list" | "image" | "video" | "FAQ" | "icon"
  contentType: ContentType
  content:
    | textContent
    | imageContent
    | videoContent
    | listContent
    | faqContent
    | iconContent
  position: number
}

export type SectionType = "heading" | "content" | "pricing" | "faq"
