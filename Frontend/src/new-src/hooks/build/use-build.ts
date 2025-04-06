import {
  BuildStep,
  navigationItems,
} from "@/components/new-dashboard/agents/build/build-content"
import { useCallback, useEffect, useState } from "react"
import { BuildSchema } from "./types"
import { useBuildActions } from "./use-build-action"

const initialFormData: BuildSchema = {
  username: "",
  password: "",
  email: "",
  scrape: false,
  name: "",
  bio: [],
  system: "",
  lore: [],
  postExamples: [],
  messageExamples: [],
  adjectives: [],
  knowledge: [],
  topics: [],
  styleAll: [],
  stylePost: [],
  styleChat: [],
  terms: false,
  postRange: {
    min: 1,
    max: 10,
  },
}

// const initialFormData: BuildSchema = {
//   username: "username",
//   password: "password",
//   email: "email@email.com",
//   scrape: false,
//   websites: ["https://www.google.com"],
//   twitterAccount: ["twitterAccount"],
//   name: "name",
//   bio: ["bio"],
//   system: "system",
//   lore: ["lore"],
//   postExamples: ["postExamples"],
//   messageExamples: [{ user: "user", content: "content" }],
//   adjectives: ["adjectives"],
//   knowledge: ["knowledge"],
//   topics: ["topics"],
//   styleAll: ["styleAll"],
//   stylePost: ["stylePost"],
//   styleChat: ["styleChat"],
//   terms: true,
//   postRange: {
//     min: 1,
//     max: 10,
//   },
// }

export const useBuild = () => {
  const [currentStep, setCurrentStep] = useState<BuildStep>("social")
  const [formData, setFormData] = useState<BuildSchema>(initialFormData)

  const {
    // scraping
    startScrape,
    scrapingStatus,
    resetScrapingStatus,
    scrapingProgress,
    scrapedData,

    // evaluation
    startEvaluation,
    evaluationStatus,
    resetEvaluationStatus,

    // deployment
    deployAgent,
    deployStatus,
  } = useBuildActions()

  const updateFormData = useCallback(
    (data: Partial<BuildSchema>) => {
      setFormData((prev) => ({ ...prev, ...data }))
    },
    [setFormData]
  )

  useEffect(() => {
    if (scrapedData && scrapingStatus === "done") {
      updateFormData({
        name: scrapedData.name || "",
        bio: scrapedData.bio || [],
        system: scrapedData.system || "",
        lore: scrapedData.lore || [],
        postExamples: scrapedData.postExamples || [],
        messageExamples: scrapedData.messageExamples || [],
        adjectives: scrapedData.adjectives || [],
        knowledge: scrapedData.knowledge || [],
        topics: scrapedData.topics || [],
        styleAll: scrapedData.styleAll || [],
        stylePost: scrapedData.stylePost || [],
        styleChat: scrapedData.styleChat || [],
      })
    }
  }, [scrapedData, scrapingStatus, updateFormData])

  const currentStepData =
    navigationItems.find((item) => item.step === currentStep) ||
    navigationItems[0]

  const currentIndex = navigationItems.findIndex(
    (item) => item.step === currentStep
  )
  const nextStep = navigationItems[currentIndex + 1]?.step
  const previousStep = navigationItems[currentIndex - 1]?.step

  const handleNextStep = (step?: BuildStep) => {
    if (step) {
      setCurrentStep(step)
    } else if (nextStep) {
      setCurrentStep(nextStep)
    }
  }

  const handlePreviousStep = (step?: BuildStep) => {
    if (step) {
      setCurrentStep(step)
    } else if (previousStep) {
      setCurrentStep(previousStep)
    }
  }

  return {
    // form
    formData,
    updateFormData,

    // navigation
    currentStep,
    setCurrentStep,
    currentStepData,
    handleNextStep,
    handlePreviousStep,

    // actions
    startScrape,
    scrapingStatus,
    scrapingProgress,
    resetScrapingStatus,
    startEvaluation,
    evaluationStatus,
    resetEvaluationStatus,
    deployAgent,
    deployStatus,
  }
}
