import { useState } from "react"
import { InspirationSchema, SocialSchema } from "./types"

export const useBuildActions = () => {
  const [scrapingStatus, setScrapingStatus] = useState<
    "idle" | "scraping" | "done"
  >("idle")
  const [evaluationStatus, setEvaluationStatus] = useState<
    "idle" | "generating" | "done"
  >("idle")
  const [deployStatus, setDeployStatus] = useState<
    "idle" | "deploying" | "done"
  >("idle")

  const startScrape = async (
    data:
      | Partial<SocialSchema>
      | InspirationSchema
      | (Partial<SocialSchema> & Partial<InspirationSchema>)
  ) => {
    console.log("startScrape")
    console.log(data)

    setScrapingStatus("scraping")

    await new Promise((resolve) => setTimeout(resolve, 1000))

    setScrapingStatus("done")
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
    startScrape,
    resetScrapingStatus,
    evaluationStatus,
    startEvaluation,
    resetEvaluationStatus,
    deployAgent,
    deployStatus,
  }
}
