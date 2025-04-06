import {
  BuildStep,
  navigationItems,
} from "@/components/new-dashboard/agents/build/build-content"
import { useState } from "react"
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
  const [currentStep, setCurrentStep] = useState<BuildStep>("profile")
  const [formData, setFormData] = useState<BuildSchema>(initialFormData)

  const {
    // scraping
    startScrape,
    scrapingStatus,
    resetScrapingStatus,

    // evaluation
    startEvaluation,
    evaluationStatus,
    resetEvaluationStatus,

    // deployment
    deployAgent,
    deployStatus,
  } = useBuildActions()

  const updateFormData = (data: Partial<BuildSchema>) => {
    setFormData((prev) => ({ ...prev, ...data }))
  }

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
    resetScrapingStatus,
    startEvaluation,
    evaluationStatus,
    resetEvaluationStatus,
    deployAgent,
    deployStatus,
  }
}
