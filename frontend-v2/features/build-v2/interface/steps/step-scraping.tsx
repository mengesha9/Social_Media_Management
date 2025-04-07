"use client"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { AGENT_SCRAPE_STATUS_URL } from "@/constants/api"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { useCallback, useEffect, useState } from "react"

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
  const { setStep, setFormData } = useAgentBuild()
  const [scrapingProgress, setScrapingProgress] = useState(0)
  const [scrapingResults, setScrapingResults] = useState<ScrapingResult | null>(
    null
  )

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
    if (!scrapingResults) return

    setFormData((prev) => ({
      ...prev,
      bio: scrapingResults.bio || [],
      people: scrapingResults.people || [],
      knowledge: scrapingResults.knowledge || [],
      lore: scrapingResults.lore || [],
      messageExamples: formatMessageExamples(scrapingResults.messageExamples),
      postExamples: scrapingResults.postExamples || [],
      topics: scrapingResults.topics || [],
      adjectives: scrapingResults.adjectives || [],
      generalStyle: scrapingResults.style.all || [],
      chatStyle: scrapingResults.style.chat || [],
      postStyle: scrapingResults.style.post || [],
      system: scrapingResults.system || "",
      name: scrapingResults.name || "",
    }))
    setStep(3)
  }

  const getScrapingProgress = useCallback(async () => {
    const res = await fetchWithAuthClient(
      AGENT_SCRAPE_STATUS_URL(scrapingJobId)
    )
    const parsed = await res.json()
    console.log(parsed)
    if (parsed.data.progress === 100) {
      setScrapingResults(parsed.data.result.data.character)
    }
    setScrapingProgress(parsed.data.progress)
  }, [scrapingJobId])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (scrapingProgress < 100) {
      interval = setInterval(() => {
        getScrapingProgress()
      }, 1000)
    }

    return () => clearInterval(interval)
  }, [scrapingProgress, getScrapingProgress])

  return (
    <div className="flex w-[600px] flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div>Scraping...</div>
        <div className="flex w-full flex-row items-center gap-2">
          <Progress value={scrapingProgress} />
          <div>{scrapingProgress}%</div>
        </div>
        <Button
          size="sm"
          onClick={handleEndScraping}
          disabled={scrapingProgress < 100}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
