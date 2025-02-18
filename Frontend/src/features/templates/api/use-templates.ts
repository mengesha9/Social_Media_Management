"use client"
import { useEffect, useState } from "react"
import { Template } from "@/lib/types/template"

export const getTemplates = (
  initialData?: Template[],
  config?: {
    count?: string | number
  }
) => {
  const [templates, setTemplates] = useState<Template[]>(initialData || [])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        if (initialData) {
          setIsLoading(false)
          return
        }

        // assemble a query string
        const queryString = new URLSearchParams({
          includeHot: "false",
        })

        const response = await fetch(
          `/api/templates/fetch?${queryString.toString()}`,
          {
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
          }
        )
        if (!response.ok) {
          throw new Error("Failed to fetch templates")
        }
        const data = await response.json()
        console.log("Templates from API (fetch):", data)

        setTemplates(data)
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
