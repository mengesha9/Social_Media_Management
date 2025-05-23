"use client"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { AGENT_SCRAPE_STATUS_URL } from "@/constants/api"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { toast } from "@/utils/toast"
import { useCallback, useEffect, useState } from "react"
import { ProgressStep } from "./ui/progress-step"

type ScrapingResult = {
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

export default function StepScraping({
  scrapingJobId,
}: {
  scrapingJobId: string
}) {
  const { setStep, setFormData, setDisplayHeader } = useAgentBuild()
  const [scrapingProgress, setScrapingProgress] = useState(0)
  const [scrapingResults, setScrapingResults] = useState<ScrapingResult | null>(
    null
  )
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    setDisplayHeader(false)

    return () => {
      setDisplayHeader(true)
    }
  }, [setDisplayHeader])

  const formatMessageExamples = (
    messageExamples: {
      user: string
      content: string
    }[]
  ) => {
    if (!messageExamples) return []

    return messageExamples.map(
      (example: { user: string; content: string }) => ({
        user: "community_member",
        content: {
          text: example.content,
        },
      })
    )
  }

  const handleEndScraping = () => {
    if (!scrapingResults) {
      setStep(1)
      return
    }

    setFormData((prev) => ({
      ...prev,
      name: scrapingResults.name || "",
      bio: scrapingResults.bio || [],
      adjectives: scrapingResults.adjectives || [],
      systemPrompt: scrapingResults.system || "",
      postExamples: scrapingResults.postExamples || [],
      messageExamples: formatMessageExamples(scrapingResults.messageExamples),
      knowledge: scrapingResults.knowledge || [],
      lore: scrapingResults.lore || [],
      topics: scrapingResults.topics || [],
      generalStyle: scrapingResults.style.all || [],
      chatStyle: scrapingResults.style.chat || [],
      postStyle: scrapingResults.style.post || [],
    }))
    setStep(3)
  }

  const getScrapingProgress = useCallback(async () => {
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

        if (parsed.data?.result?.error) {
          console.log("Error: ", parsed.data.result.error.details)
          setHasError(true)
        } else if (parsed.data?.result?.data?.character) {
          console.log("Character data found, setting results")
          setScrapingResults(parsed.data.result.data.character)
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

  return (
    <div className="col-span-4 col-start-5 mt-32 flex flex-col gap-4">
      <div className="flex flex-col justify-center gap-2 text-center">
        <h3 className="text-xl font-medium">Scraping Data</h3>
        <p className="text-muted-foreground text-sm">
          In the process of scraping profile information
        </p>
      </div>
      <Separator />
      <div className="flex flex-col gap-2">
        <ProgressStep
          title="Scraping"
          progress={hasError ? 0 : Math.min(100, scrapingProgress * 2)}
        />
        <ProgressStep
          title="Preparing Data"
          progress={
            hasError || scrapingProgress <= 50
              ? 0
              : Math.min(100, (scrapingProgress - 50) * 2)
          }
        />
      </div>
      <div className="flex flex-row justify-between">
        <Button
          onClick={() => setStep(1)}
          className="w-fit"
          size="sm"
          variant="outline"
        >
          Cancel
        </Button>
        <Button
          onClick={handleEndScraping}
          disabled={!hasError && scrapingProgress < 100}
          className="w-fit"
          size="sm"
        >
          {hasError ? "Back" : "Next"}
        </Button>
      </div>
    </div>
  )
}
