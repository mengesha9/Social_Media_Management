import { agentsTable, charactersTable } from "@/db/schema"
import { InferSelectModel } from "drizzle-orm"
import { useCallback, useEffect, useState } from "react"
import { BuildStep, navigationItems } from "./interface/build-content"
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

const safelyGetMessageExamples = (
  data: unknown
): { user: string; content: string }[] => {
  if (!data || !Array.isArray(data)) return []
  return data.map((item) => ({
    user:
      item && typeof item === "object" && "user" in item
        ? String(item.user)
        : "",
    content:
      item && typeof item === "object" && "content" in item
        ? String(item.content)
        : "",
  }))
}

type AgentSchema = InferSelectModel<typeof agentsTable>
type CharacterSchema = InferSelectModel<typeof charactersTable>

const initialFormDataFromAgent = (
  agent: AgentSchema,
  character: CharacterSchema
): BuildSchema => {
  return {
    ...initialFormData,
    username: "",
    password: "",
    email: "",
    name: agent.name,
    bio: character.bio,
    system: character.systemPrompt,
    lore: character.lore,
    postExamples: character.postExamples,
    messageExamples: safelyGetMessageExamples(character.messageExamples),
    adjectives: character.adjectives,
    knowledge: character.knowledge,
    topics: character.topics,
    styleAll: character.generalStyle,
    stylePost: character.postStyle,
    styleChat: character.chatStyle,
    terms: true,
    postRange: {
      min: 1,
      max: 10,
    },
  }
}
export const useBuild = ({
  character,
  agent,
  mode,
}: {
  character?: CharacterSchema
  agent?: AgentSchema
  mode: "build" | "edit"
}) => {
  const [currentStep, setCurrentStep] = useState<BuildStep>(
    mode === "build" ? "social" : "profile"
  )
  const [formData, setFormData] = useState<BuildSchema>(
    character && agent
      ? initialFormDataFromAgent(agent, character)
      : initialFormData
  )

  console.log("agent: ", agent)
  console.log("character: ", character)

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
