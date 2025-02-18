import getTemplates from "@/lib/database/templates/getTemplates"
import TemplateFeed from "./template-feed"

export type TemplateFetchConfig = {
  hot: {
    display: boolean
    title?: string
    subtitle?: string
  }
  categories: {
    display: boolean
    title?: string
    subtitle?: string
  }
  all: {
    display: boolean
    title?: string
    subtitle?: string
    filter?: boolean
    count?: string | number
  }
}

export default async function TemplateFetch({
  config = {
    hot: {
      display: true,
    },
    categories: {
      display: true,
    },
    all: {
      display: true,
      filter: true,
      count: "unlimited",
    },
  },
  paddingTop = "default",
  paddingBottom = "md",
}: {
  config?: TemplateFetchConfig
  paddingTop?: "default" | "none"
  paddingBottom?: "sm" | "md" | "lg" | "none"
}) {
  const templates = await getTemplates()
  return (
    <TemplateFeed
      config={config}
      paddingTop={paddingTop}
      paddingBottom={paddingBottom}
      initialData={templates}
    />
  )
}
