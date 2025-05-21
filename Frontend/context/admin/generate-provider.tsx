"use client"

import { AGENT_SCRAPE_STATUS_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"

export type ScrapingResult = {
  bio: string[]
  people: string[]
  knowledge: string[]
  lore: string[]
  messageExamples: { user: string; content: string }[]
  postExamples: string[]
  topics: string[]
  adjectives: string[]
  style: { all: string[]; chat: string[]; post: string[] }
  system: string
  name: string
}

interface GenerateContextType {
  isScraping: boolean
  setIsScraping: (isScraping: boolean) => void
  scrapingJobId: string | null
  handleSetScrapingJobId: (scrapingJobId: string | null) => void
  scrapingResults: ScrapingResult[] | []
  updateScrapingResults: (newScrapingResults: ScrapingResult) => void
  isGenerating: boolean
}

const GenerateContext = createContext<GenerateContextType>(
  {} as GenerateContextType
)

export const GenerateProvider = ({ children }: { children: ReactNode }) => {
  const [isScraping, setIsScraping] = useState(false)
  const [scrapingJobId, setScrapingJobId] = useState<string | null>(null)
  const [scrapingResults, setScrapingResults] = useState<ScrapingResult[] | []>(
    []
  )
  const [scrapingProgress, setScrapingProgress] = useState(0)
  const [hasError, setHasError] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  // Custom setter for scrapingJobId that also resets progress
  const handleSetScrapingJobId = useCallback((jobId: string | null) => {
    setScrapingJobId(jobId)
    // Reset progress when setting a new job ID
    if (jobId) {
      setScrapingProgress(0)
      setHasError(false)
    }
  }, [])

  const updateScrapingResults = useCallback(
    (newScrapingResults: ScrapingResult) => {
      console.log("currentScrapingResults", scrapingResults)
      console.log("newScrapingResults", newScrapingResults)

      const newScrapingResultsArray = [
        ...scrapingResults,
        newScrapingResults,
      ]

      setScrapingResults(newScrapingResultsArray)
    },
    []
  )

  const getScrapingProgress = useCallback(async () => {
    if (!scrapingJobId) return

    try {
      console.log("Fetching scraping status for job ID:", scrapingJobId)

      const res = await fetchWithAuthClient(
        AGENT_SCRAPE_STATUS_URL(scrapingJobId)
      )

      console.log("Response status:", res.status)

      if (!res.ok) {
        throw new Error(`HTTP error! Status: ${res.status}`)
      }

      const parsed = await res.json()
      console.log(
        "Complete response structure:",
        JSON.stringify(parsed, null, 2)
      )

      // Get progress from the new response format
      if (parsed.data?.progress !== undefined) {
        console.log(
          "Setting progress from parsed.data.progress:",
          parsed.data.progress
        )
        setScrapingProgress(parsed.data.progress)
      }

      // Check job completion and set results if available
      if (parsed.status === "success" && parsed.data?.state === "completed") {
        console.log("Job completed successfully")

        if (parsed.data?.result?.data?.character) {
          console.log("Character data found, setting results")
          updateScrapingResults(parsed.data.result.data.character)
          setScrapingProgress(100) // Ensure progress is 100% when job is complete
        } else {
          console.log(
            "Job completed but no character data found. Available data:",
            parsed.data?.result?.data
              ? Object.keys(parsed.data.result.data)
              : "None"
          )
        }
      }

      // Check if the response has an error status
      if (parsed.status === "error") {
        throw new Error(parsed.message || "An error occurred during scraping")
      }
    } catch (error) {
      console.error("Error fetching scraping status:", error)

      // Set error state to stop the interval
      setHasError(true)

      // Set progress to 100 to disable the Next button
      setScrapingProgress(100)

      // Show toast with error message
      toast({
        title: "Scraping Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to fetch scraping status",
        variant: "destructive",
      })
    }
  }, [scrapingJobId])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (scrapingProgress < 100 && !hasError) {
      interval = setInterval(() => {
        getScrapingProgress()
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [scrapingProgress, getScrapingProgress, hasError])

  useEffect(() => {
    // Set isGenerating based on if we have a jobId
    setIsGenerating(!!scrapingJobId)

    // Reset progress when setting a new job ID
    if (scrapingJobId) {
      setScrapingProgress(0)
      setHasError(false)
    }
  }, [scrapingJobId])

  useEffect(() => {
    // When progress is 100%, clear the scrapingJobId
    if (scrapingProgress === 100) {
      setScrapingJobId(null)
    }
  }, [scrapingProgress, setScrapingJobId])

  return (
    <GenerateContext.Provider
      value={{
        isScraping,
        setIsScraping,
        scrapingJobId,
        handleSetScrapingJobId,
        scrapingResults,
        updateScrapingResults,
        isGenerating,
      }}
    >
      {children}
    </GenerateContext.Provider>
  )
}

export function useGenerate() {
  const context = useContext(GenerateContext)
  if (!context) {
    throw new Error("useGenerate must be used within a GenerateProvider")
  }
  return context
}
