import { checkScrapeJobStatus } from "@/utils/build/checkScrapeJobStatus"
import { createScrapeJob } from "@/utils/build/createScrapeJob"
import { useState } from "react"
import { BuildSchema, InspirationSchema, SocialSchema } from "./types"

export const useBuildActions = () => {
  const [scrapingStatus, setScrapingStatus] = useState<
    "idle" | "scraping" | "done"
  >("idle")
  const [scrapingProgress, setScrapingProgress] = useState<number>(0)
  const [scrapedData, setScrapedData] = useState<Partial<BuildSchema> | null>(
    null
  )
  const [evaluationStatus, setEvaluationStatus] = useState<
    "idle" | "generating" | "done"
  >("idle")
  const [deployStatus, setDeployStatus] = useState<
    "idle" | "deploying" | "done"
  >("idle")

  const startScrape = async (
    data: Partial<SocialSchema> | InspirationSchema
  ) => {
    console.log("startScrape")
    console.log(data)

    setScrapingStatus("scraping")

    const response = await createScrapeJob(data)

    if (!response.success) {
      setScrapingStatus("done")
      console.error(response.error)
      return
    }

    let progress = 0
    if (response.success && response.data) {
      console.log("Scraping job created", response.data)

      // Poll the job status until progress reaches 100%
      while (progress < 100) {
        const responseStatus = await checkScrapeJobStatus(response.data.jobId)

        if (responseStatus.success && responseStatus.data) {
          if (responseStatus.data.data.progress === 100) {
            setScrapingStatus("done")

            const character = responseStatus.data.data.result.data.character

            const characterData = {
              name: character.name,
              bio: character.bio,
              system: character.system,
              lore: character.lore,
              postExamples: character.postExamples,
              messageExamples: character.messageExamples,
              adjectives: character.adjectives,
              knowledge: character.knowledge,
              topics: character.topics,
              styleAll: character.style.all,
              stylePost: character.style.post,
              styleChat: character.style.chat,
            }

            console.log("Scraping job done", characterData)
            setScrapedData(characterData)
          }

          progress = responseStatus.data.data.progress
          setScrapingProgress(progress)
          console.log("Scraping job status", progress)

          // Wait a bit before checking again
          if (progress < 100) {
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }
        } else {
          // If there's an error checking status, break the loop
          console.error("Error checking job status", responseStatus.error)
          break
        }
      }
    }
  }

  const resetScrapingStatus = () => {
    setScrapingStatus("idle")
  }

  const startEvaluation = async () => {
    console.log("startEvaluation")
    setEvaluationStatus("generating")

    await new Promise((resolve) => setTimeout(resolve, 1000))

    setEvaluationStatus("done")
  }

  const resetEvaluationStatus = () => {
    setEvaluationStatus("idle")
  }

  const deployAgent = async () => {
    console.log("deployAgent")
    setDeployStatus("deploying")

    await new Promise((resolve) => setTimeout(resolve, 1000))

    setDeployStatus("done")
  }

  return {
    scrapingStatus,
    scrapingProgress,
    scrapedData,
    startScrape,
    resetScrapingStatus,
    evaluationStatus,
    startEvaluation,
    resetEvaluationStatus,
    deployAgent,
    deployStatus,
  }
}
