"use client"

import { useState, useEffect, useRef } from "react"
import { BuildSchema } from "@/hooks/agents/types"
import { buildAction } from "@/hooks/agents/fetches"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"

interface ScraperHandlerProps {
  formData: BuildSchema
  onScrapingComplete: (data: Partial<BuildSchema>) => void
  onScrapingError: (error: string) => void
}

export default function ScraperHandler({
  formData,
  onScrapingComplete,
  onScrapingError,
}: ScraperHandlerProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [loadingProgress, setLoadingProgress] = useState(0)
  const [loadingStatus, setLoadingStatus] = useState(
    "Starting scraping process..."
  )
  const [jobId, setJobId] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [scrapedData, setScrapedData] = useState<Partial<BuildSchema> | null>(
    null
  )
  const jobSubmittedRef = useRef(false)

  useEffect(() => {
    if (jobSubmittedRef.current) return

    async function submitScrapingJob() {
      try {
        jobSubmittedRef.current = true
        setLoadingStatus("Submitting scraping job...")

        const response = await buildAction.onScrape(formData)

        if (response.status !== 200 || !response.jobId) {
          setIsLoading(false)
          onScrapingError(response.error || "Failed to submit scraping job")
          return
        }

        setJobId(response.jobId)
        setLoadingProgress(10)
        setLoadingStatus("Scraping job submitted successfully...")
      } catch {
        setIsLoading(false)
        onScrapingError("Failed to submit scraping job")
      }
    }

    submitScrapingJob()
  }, [formData, onScrapingError])

  useEffect(() => {
    if (!jobId) return

    let isMounted = true
    let pollInterval: NodeJS.Timeout | null = null

    async function pollJobStatus() {
      try {
        const response = await buildAction.pollScrapeJob(jobId as string)
        console.log("Poll response:", response)

        if (!isMounted) return

        if (response.status !== 200) {
          setIsLoading(false)
          onScrapingError(response.error || "Failed to poll scraping job")
          return
        }

        if (response.progress !== undefined) {
          setLoadingProgress(Math.round(response.progress))
        }

        if (response.state === "completed" && response.data) {
          setLoadingProgress(100)
          setLoadingStatus("Scraping complete!")

          console.log("Raw scraped data:", JSON.stringify(response.data))

          // Process the character data from the response
          let processedData: Partial<BuildSchema> = {}

          if ("character" in response.data) {
            const characterData = response.data.character || {}
            console.log(
              "Character data from scraper:",
              JSON.stringify(characterData)
            )

            // Map the character data to the BuildSchema format
            processedData = {
              // Basic profile information
              name: characterData?.name || "",
              bio: characterData?.bio || [],
              system: characterData?.system || "",
              lore: characterData?.lore || [],
              postExamples: characterData?.postExamples || [],

              // Voice information
              adjectives: characterData?.adjectives || [],
              knowledge: characterData?.knowledge || [],
              topics: characterData?.topics || [],
              styleAll: characterData?.style?.all || [],
              stylePost: characterData?.style?.post || [],
              styleChat: characterData?.style?.chat || [],

              // Cloning information
              websites: characterData?.websites?.map((site) => site.url) || [],

              // Transform message examples
              messageExamples: (characterData?.messageExamples || []).map(
                (example) => ({
                  user: example?.user || "Community Member",
                  content:
                    typeof example?.content === "string"
                      ? example.content
                      : example?.content?.text || "",
                })
              ),
            }

            console.log(
              "Processed data for form:",
              JSON.stringify(processedData)
            )
          } else {
            // Handle case where response.data is already in BuildSchema format
            console.log("Data already in BuildSchema format")
            processedData = response.data as Partial<BuildSchema>
          }

          setScrapedData(processedData)
          setShowSuccess(true)
          if (pollInterval) clearInterval(pollInterval)
          return
        }

        if (response.state === "active") {
          setLoadingStatus("Processing social media data...")
        } else if (response.state === "failed") {
          setIsLoading(false)
          onScrapingError("Scraping job failed")
          if (pollInterval) clearInterval(pollInterval)
        }
      } catch (error) {
        console.error("Error in polling:", error)
        if (!isMounted) return
        setIsLoading(false)
        onScrapingError("Failed to poll scraping job status")
        if (pollInterval) clearInterval(pollInterval)
      }
    }

    pollJobStatus()
    pollInterval = setInterval(pollJobStatus, 5000)

    return () => {
      isMounted = false
      if (pollInterval) clearInterval(pollInterval)
    }
  }, [jobId, onScrapingError])

  const handleScrapingComplete = () => {
    if (scrapedData) {
      console.log("Original form data:", JSON.stringify(formData))
      console.log("Scraped data to merge:", JSON.stringify(scrapedData))

      const mergedData = {
        ...formData,
        ...scrapedData,
        username: formData.username,
        email: formData.email,
        password: formData.password,
        websites: formData.websites || [],
        twitterAccount: formData.twitterAccount || [],
        scrape: true,
      }

      console.log("Final merged data:", JSON.stringify(mergedData))
      onScrapingComplete(mergedData)
    }
  }

  if (!isLoading) return null

  return (
    <AgentLoading
      type="scraper"
      loadingProgress={loadingProgress}
      loadingStatus={loadingStatus}
      showSuccess={showSuccess}
      onScrapeComplete={handleScrapingComplete}
    />
  )
}
