"use client"

import { createAgent } from "@/mutations/agent/createAgent"
import { modifyAgent } from "@/mutations/agent/modifyAgent"
import {
  evaluationSchema,
  fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import {
  CharacterEvaluation,
  EvaluationPost,
  FullAgentInfo,
} from "@/types/agent"
import {
  convertAgentToFormData,
  convertEvaluationCharacterToFormData,
} from "@/utils/build/convertAgentToFormData"
import { createEvaluationData } from "@/utils/build/createEvaluationData"
import { createCharacter } from "@/utils/build/evaluation/createCharacter"
import { generatePosts } from "@/utils/build/evaluation/generatePosts"
import { updatePosts } from "@/utils/build/evaluation/updatePosts"
import { toast } from "@/utils/toast"
import React, { createContext, useContext, useState } from "react"
import { z } from "zod"

export type AgentBuildFormData = z.infer<typeof fullAgentBuildSchema>
export type EvaluationData = z.infer<typeof evaluationSchema>

export type FormStep =
  | "voice"
  | "profile"
  | "settings"
  | "evaluation"
  | "social"
  | "inspiration"

const initialFormData: AgentBuildFormData = {
  name: "",
  modelProvider: "openai",
  email: "",
  username: "",
  password: "",
  twitterAccounts: "",
  websites: "",
  systemPrompt: "",
  adjectives: [],
  bio: [],
  knowledge: [],
  lore: [],
  generalStyle: [],
  chatStyle: [],
  postStyle: [],
  topics: [],
  postExamples: [],
  messageExamples: [
    {
      user: "community_member",
      content: {
        text: "",
      },
    },
  ],
  postRate: {
    min: 10,
    max: 50,
  },
}

interface AgentBuildContextType {
  // Form
  formData: AgentBuildFormData
  step: number
  setStep: (step: number) => void
  setFormData: React.Dispatch<React.SetStateAction<AgentBuildFormData>>
  mode: "build" | "edit"
  displayHeader: boolean
  setDisplayHeader: (displayHeader: boolean) => void
  completionPercentage: () => number
  handleUpdateCompletionProgress: (key: FormStep, value: boolean) => void
  completionProgress: Partial<{
    [key in FormStep]: boolean
  }>
  displayFormError: boolean

  // Build
  handleDeployAgent: () => Promise<{
    data: boolean | null
    error: string | null
  }>
  handleUpdateAgent: () => Promise<{
    data: boolean | null
    error: string | null
  }>

  // Evaluation
  evaluationLoading: boolean
  setEvaluationLoading: (value: boolean) => void
  evaluationPosts: EvaluationPost[]
  handlePrepareEvaluation: () => Promise<{
    data: EvaluationPost[]
    error: string | null
  }>
  handleEvaluatePosts: (evaluation: CharacterEvaluation) => Promise<{
    data: EvaluationPost[]
    error: string | null
  }>
}

const AgentBuildContext = createContext<AgentBuildContextType>(
  {} as AgentBuildContextType
)

interface AgentBuildProviderProps {
  children: React.ReactNode
  initialAgent?: FullAgentInfo
}

export function AgentBuildProvider({
  children,
  initialAgent,
}: AgentBuildProviderProps) {
  const [formData, setFormData] = useState<AgentBuildFormData>(
    initialAgent ? convertAgentToFormData(initialAgent) : initialFormData
  )

  const [displayHeader, setDisplayHeader] = useState<boolean>(true)
  const [displayFormError, setDisplayFormError] = useState<boolean>(false)
  const [evaluationPosts, setEvaluationPosts] = useState<EvaluationPost[]>([])
  const [evaluationData, setEvaluationData] = useState<EvaluationData | null>(
    null
  )
  const [evaluationLoading, setEvaluationLoading] = useState<boolean>(false)

  const mode = initialAgent ? "edit" : "build"
  const [step, setStep] = useState<number>(mode === "build" ? 1 : 3)

  const [completionProgress, setCompletionProgress] = useState<
    Partial<{
      [key in FormStep]: boolean
    }>
  >({
    profile: false,
    voice: false,
    settings: true,
  })

  const completionPercentage = () => {
    return (
      (Object.values(completionProgress).filter((value) => value).length /
        Object.keys(completionProgress).length) *
      100
    )
  }

  const handleUpdateCompletionProgress = (key: FormStep, value: boolean) => {
    setCompletionProgress({ ...completionProgress, [key]: value })
  }

  const handleDeployAgent = async () => {
    console.log("Form Data: ", formData)

    const { data, error } = await createAgent(formData)
    if (error) {
      toast({
        title: "Agent Build Error",
        description: error,
      })
    }

    if (data) {
      toast({
        title: "Agent Built",
        description: "Agent built successfully",
      })
    }

    return { data, error }
  }

  const handleUpdateAgent = async () => {
    if (!initialAgent?.id) {
      return { data: null, error: "Agent ID not found" }
    }

    const { data, error } = await modifyAgent(initialAgent.id, formData)
    if (error) {
      toast({
        title: "Agent Update Error",
        description: error,
      })
    }

    if (data) {
      toast({
        title: "Agent Updated",
        description: "Agent updated successfully",
      })
    }

    return { data, error }
  }

  const handlePrepareEvaluation = async (): Promise<{
    data: EvaluationPost[]
    error: string | null
  }> => {
    if (completionPercentage() < 100) {
      toast({
        title: "Incomplete Agent",
        description:
          "Please complete your agent before preparing for evaluation",
      })
      setDisplayFormError(true)
      return { data: [], error: "Incomplete Agent" }
    }

    const evaluationData = await createEvaluationData(formData)
    const characterResponse = await createCharacter(evaluationData)

    if (characterResponse.error) {
      toast({
        title: "Evaluation Error",
        description: characterResponse.error,
      })
      console.error("Evaluation Error: ", characterResponse.error)
      return { data: [], error: characterResponse.error }
    }

    setEvaluationData(evaluationData)

    const evaluationPosts = await generatePosts(evaluationData)

    if (evaluationPosts.error) {
      toast({
        title: "Evaluation Error",
        description: evaluationPosts.error,
      })
      console.error("Evaluation Error: ", evaluationPosts.error)
      setStep(5)
      return { data: [], error: evaluationPosts.error }
    }

    if (evaluationPosts.posts.length === 0) {
      toast({
        title: "Evaluation Error",
        description: "Failed to generate posts",
      })
      console.error("Evaluation Error: ", evaluationPosts.error)
      setStep(5)
      return { data: [], error: "Failed to generate posts" }
    }

    setEvaluationPosts(evaluationPosts.posts)

    toast({
      title: "Evaluation Prepared",
      description:
        "Your agent has been prepared for evaluation and is ready for review.",
    })

    return { data: evaluationPosts.posts, error: null }
  }

  const handleEvaluatePosts = async (
    evaluation: CharacterEvaluation
  ): Promise<{
    data: EvaluationPost[]
    error: string | null
  }> => {
    if (!evaluationData) {
      toast({
        title: "Evaluation Error",
        description: "Evaluation data not found",
      })
      console.error("Evaluation Error: ", "Evaluation data not found")
      return { data: [], error: "Evaluation data not found" }
    }

    const result = await updatePosts(evaluationData, evaluation)

    if (result.error || !result.data.updatedCharacter) {
      toast({
        title: "Evaluation Error",
        description: result.error || "Failed to update posts",
      })
      console.error(
        "Evaluation Error: ",
        result.error || "Failed to update posts"
      )
      return { data: [], error: result.error }
    }

    const { posts, updatedCharacter } = result.data

    setEvaluationPosts(posts)
    setEvaluationData(updatedCharacter)

    const updatedFormData = convertEvaluationCharacterToFormData(
      formData,
      updatedCharacter
    )

    setFormData(updatedFormData)

    toast({
      title: "Evaluation Completed",
      description:
        "Your agent has been re-evaluated and is ready for your review.",
    })

    return { data: posts, error: null }
  }

  return (
    <AgentBuildContext.Provider
      value={{
        // Form
        formData,
        step,
        setStep,
        setFormData,
        mode,
        displayHeader,
        setDisplayHeader,
        completionPercentage,
        handleUpdateCompletionProgress,
        completionProgress,
        displayFormError,

        // Build
        handleDeployAgent,
        handleUpdateAgent,

        // Evaluation
        evaluationLoading,
        setEvaluationLoading,
        evaluationPosts,
        handlePrepareEvaluation,
        handleEvaluatePosts,
      }}
    >
      {children}
    </AgentBuildContext.Provider>
  )
}

export function useAgentBuild() {
  const context = useContext(AgentBuildContext)
  if (!context) {
    throw new Error("useAgentBuild must be used within a AgentBuildProvider")
  }
  return context
}
