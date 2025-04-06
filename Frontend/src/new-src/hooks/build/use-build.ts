import {
  BuildStep,
  navigationItems,
} from "@/components/new-dashboard/agents/build/build-content"
import { useState } from "react"
import { BuildSchema } from "./types"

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

export const useBuild = () => {
  const [currentStep, setCurrentStep] = useState<BuildStep>("social")
  const [formData, setFormData] = useState<BuildSchema>(initialFormData)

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

  const handleNextStep = () => {
    if (nextStep) {
      setCurrentStep(nextStep)
    }
  }

  const handlePreviousStep = () => {
    if (previousStep) {
      setCurrentStep(previousStep)
    }
  }

  return {
    formData,
    updateFormData,
    currentStep,
    setCurrentStep,
    currentStepData,
    handleNextStep,
    handlePreviousStep,
  }
}
