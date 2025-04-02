import { TemplateType } from "@/lib/enums/template"
import { Template } from "@/lib/types/template"

// Use a string value for the character ID
const defaultCharacterId = "00000000-0000-0000-0000-000000000000"

// Set a current date for all templates
const currentDate = new Date()

export const DEFAULT_TEMPLATE: Template = {
  id: "a1b2c3d4e5f6g7h8",
  name: "EngageBot",
  type: TemplateType.X,
  description: "Default template for engagement",
  character: defaultCharacterId,
  isHot: false,
  category: "Industry",
  createdAt: currentDate,
  updatedAt: currentDate,
  users: 0,
  details: {
    content: [],
  },
}

export const TEMPLATES: Template[] = [
  {
    id: "saas",
    name: "SaaS",
    type: TemplateType.X,
    description:
      "This template is tailored for SaaS startups looking to communicate their vision and showcase product innovations.",
    category: "Industry",
    character: defaultCharacterId,
    isHot: false,
    createdAt: currentDate,
    updatedAt: currentDate,
    users: 212,
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in SaaS",
          text: "The SaaS industry thrives on innovation and customer-centricity.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "From product updates to customer success stories, this template adapts to every communication need.",
        },
      ],
    },
  },
  {
    id: "ecommerce",
    name: "Ecommerce",
    type: TemplateType.X,
    description:
      "This template is designed for ecommerce businesses to engage with customers and share product updates.",
    category: "Industry",
    character: defaultCharacterId,
    isHot: false,
    createdAt: currentDate,
    updatedAt: currentDate,
    users: 64,
    details: {
      content: [
        {
          type: "text",
          header: "An Expert in Ecommerce",
          text: "E-commerce businesses often face challenges like showcasing products and handling customer inquiries.",
        },
        {
          type: "text",
          header: "Instant ROI",
          text: "This template boosts your business by saving time on repetitive tasks and improving customer engagement.",
        },
      ],
    },
  },
]
