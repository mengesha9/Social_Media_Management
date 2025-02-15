import { useEffect, useState } from "react"
import { Template } from "@/lib/types/template"
import { TemplateType } from "@/lib/enums/template"

interface APITemplate {
  id: string
  category: string
  hot_template?: boolean
  details: {
    content: any[]
  }
  character: {
    Data: {
      Adjectives: string[]
      Bio: string[]
      Clients: string[]
      Knowledge: string[]
      LinkedIn: string
      Name: string
      Topics: string[]
      Style: {
        All: string[]
        Chat: string[]
        Post: string[]
      }
      System: string
      MessageExamples: string[]
      PostExamples: string[]
      Website: string
      Lore: string[]
    }
    ProfileData: {
      Data: {
        name: string
      }
    }
  }
  // Add other API fields as needed
}

const determineTemplateType = (clients: string[]): TemplateType => {
  if (!clients || clients.length === 0) return TemplateType.NOT_FOUND

  // Convert clients to lowercase for case-insensitive comparison
  const lowerClients = clients.map((c) => c.toLowerCase())

  // Prioritize platforms in order of importance/usage
  const platformPriority = [
    { platform: "x", type: TemplateType.X },
    { platform: "twitter", type: TemplateType.X },
    { platform: "instagram", type: TemplateType.INSTAGRAM },
    { platform: "linkedin", type: TemplateType.LINKEDIN },
    { platform: "facebook", type: TemplateType.FACEBOOK },
    { platform: "youtube", type: TemplateType.YOUTUBE },
  ]

  // Find the highest priority platform that exists in the clients array
  const matchedPlatform = platformPriority.find(({ platform }) =>
    lowerClients.includes(platform)
  )

  return matchedPlatform?.type || TemplateType.NOT_FOUND
}

const transformAPITemplate = (apiTemplate: APITemplate): Template => {
  const formatTemplateName = (name: string) => {
    if (name.includes("_")) {
      // Split by underscore, capitalize each word, and join with space
      return name
        .split("_")
        .map(
          (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        )
        .join(" ")
    }
    // Just capitalize the first letter for single words
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()
  }

  const formatDescription = (description: string) => {
    if (!description) return ""
    const formattedDesc =
      description.charAt(0).toUpperCase() + description.slice(1)
    return formattedDesc.endsWith(".") ? formattedDesc : formattedDesc + "."
  }

  return {
    id: apiTemplate.id,
    name: formatTemplateName(
      apiTemplate.character?.Data?.Name || "Untitled Template"
    ),
    type: determineTemplateType(apiTemplate.character?.Data?.Clients || []),
    description: formatDescription(apiTemplate.character?.Data?.Bio?.[0] || ""),
    users: 0, // You might want to get this from a different field
    details: {
      content: apiTemplate.details?.content || [],
    },
    category: (apiTemplate.category.charAt(0).toUpperCase() +
      apiTemplate.category.slice(1)) as "Industry" | "People",
    character: apiTemplate.character, // Include the entire character object
    hotTemplate: apiTemplate.hot_template || false,
  }
}

// Cache interface
interface TemplateCache {
  data: Template[]
  timestamp: number
}

// Cache duration: 5 minutes
const CACHE_DURATION = 5 * 60 * 1000

const getTemplatesFromCache = (): TemplateCache | null => {
  const cached = localStorage.getItem("templateCache")
  return cached ? JSON.parse(cached) : null
}

const setTemplatesCache = (templates: Template[]) => {
  const cache: TemplateCache = {
    data: templates,
    timestamp: Date.now(),
  }
  localStorage.setItem("templateCache", JSON.stringify(cache))
}

export const getTemplates = () => {
  const [templates, setTemplates] = useState<Template[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const now = Date.now()
        const cachedData = getTemplatesFromCache()

        if (cachedData && now - cachedData.timestamp < CACHE_DURATION) {
          console.log("Templates from cache:", cachedData.data)
          setTemplates(cachedData.data)
          setIsLoading(false)
          return
        }

        const response = await fetch("http://localhost:8080/user/templates", {
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        })
        if (!response.ok) {
          throw new Error("Failed to fetch templates")
        }
        const data = await response.json()
        console.log("Templates from API (fetch):", data)
        const transformedTemplates = Array.isArray(data)
          ? data.map(transformAPITemplate)
          : []

        // Update cache
        setTemplatesCache(transformedTemplates)

        setTemplates(transformedTemplates)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err : new Error("An error occurred"))
      } finally {
        setIsLoading(false)
      }
    }

    fetchTemplates()
  }, [])

  return { templates, isLoading, error }
}
