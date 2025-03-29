"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { BuildSchema } from "@/hooks/agents/types"
import { buildAction } from "@/hooks/agents/fetches"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"
import useUser from "@/hooks/use-user"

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
  const { user } = useUser()
  const router = useRouter()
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
      } catch (error) {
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
          setScrapedData(response.data)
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
      onScrapingComplete({
        ...formData,
        ...scrapedData,
        username: formData.username,
        email: formData.email,
        password: formData.password,
        websites: formData.websites || [],
        twitterAccount: formData.twitterAccount || [],
        scrape: true,
      })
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
