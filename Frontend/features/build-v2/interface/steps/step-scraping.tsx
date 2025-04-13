"use client"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { AGENT_SCRAPE_STATUS_URL } from "@/constants/api"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { Clipboard } from "lucide-react"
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
  const { setStep, setFormData, setDisplayHeader } = useAgentBuild()
  const [scrapingProgress, setScrapingProgress] = useState(0)
  const [scrapingResults, setScrapingResults] = useState<ScrapingResult | null>(
    null
  )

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

    console.log("Scraping Results: ", scrapingResults)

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
    <div className="col-span-4 col-start-5 mt-32 flex flex-col gap-4">
      <div className="flex flex-col justify-center gap-2 text-center">
        <h3 className="text-xl font-medium">Scraping Data</h3>
        <p className="text-muted-foreground text-sm">
          In the process of scraping profile information
        </p>
      </div>
      <Separator />
      <div className="flex flex-col gap-2">
        <div className="rounded-md border border-gray-200 p-3">
          <div className="flex flex-row items-center justify-between">
            <div className="flex flex-row items-center gap-3">
              <div className="rounded-md border border-gray-200 p-2">
                <Clipboard className="text-muted-foreground h-4 w-4" />
              </div>
              <h4 className="text-sm font-medium">Scraping</h4>
            </div>
            <div className="w-fit">
              <p className="text-muted-foreground text-sm">
                {Math.min(100, scrapingProgress * 2)}%
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-md border border-gray-200 p-3">
          <div className="flex flex-row items-center justify-between">
            <div className="flex flex-row items-center gap-3">
              <div className="rounded-md border border-gray-200 p-2">
                <Clipboard className="text-muted-foreground h-4 w-4" />
              </div>
              <h4 className="text-sm font-medium">Preparing Data</h4>
            </div>
            <div className="w-fit">
              <p className="text-muted-foreground text-sm">
                {scrapingProgress <= 50 ? 0 : Math.min(100, (scrapingProgress - 50) * 2)}%
              </p>
            </div>
          </div>
        </div>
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
          disabled={scrapingProgress < 100}
          className="w-fit"
          size="sm"
        >
          Next
        </Button>
      </div>
    </div>
  )
}
