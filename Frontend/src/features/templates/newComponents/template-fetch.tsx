import getTemplates from "@/lib/database/templates/getTemplates"
import TemplateFeed from "./template-feed"
import { Template } from "@/lib/types/template"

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
  displayEnvironment = "templates",
}: {
  displayEnvironment?: "templates" | "overview"
}) {
  const templates = await getTemplates({
    limit: 50,
  })
  return (
    <TemplateFeed
      displayEnvironment={displayEnvironment}
      initialData={templates as unknown as Template[]}
      // initialData={templates}
    />
  )
}
