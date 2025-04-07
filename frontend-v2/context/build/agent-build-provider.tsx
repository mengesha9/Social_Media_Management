"use client"
import { useToast } from "@/hooks/use-toast"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import {
  CharacterEvaluation,
  EvaluationPost,
  FullAgentInfo,
} from "@/types/agent"
import { buildAgent } from "@/utils/build/buildAgent"
import { convertAgentToFormData } from "@/utils/build/convertAgentToFormData"
import { evaluatePost } from "@/utils/build/evaluatePost"
import { modifyAgent } from "@/utils/build/modifyAgent"
import { prepareEvaluation } from "@/utils/build/prepareEvaluation"
import React, { createContext, useContext, useState } from "react"
import { z } from "zod"

export type AgentBuildFormData = z.infer<typeof fullAgentBuildSchema>

const initialFormData = {
  name: "",
  modelProvider: "openai",
  email: "",
  username: "",
  password: "",
  twitterAccounts: "",
  websites: "",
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
} satisfies AgentBuildFormData

interface AgentBuildContextType {
  // Form
  formData: AgentBuildFormData
  step: number
  setStep: (step: number) => void
  setFormData: React.Dispatch<React.SetStateAction<AgentBuildFormData>>
  mode: "build" | "edit"

  // Build
  handleDeployAgent: () => Promise<{
    data: string | null
    error: string | null
  }>
  handleUpdateAgent: () => Promise<{
    data: string | null
    error: string | null
  }>

  // Evaluation
  evaluationPosts: EvaluationPost[]
  handlePrepareEvaluation: ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => Promise<{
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
  const { toast } = useToast()
  const [formData, setFormData] = useState<AgentBuildFormData>(
    initialAgent ? convertAgentToFormData(initialAgent) : initialFormData
  )
  const [evaluationPosts, setEvaluationPosts] = useState<EvaluationPost[]>([])

  const mode = initialAgent ? "edit" : "build"
  const [step, setStep] = useState<number>(mode === "build" ? 5 : 3)

  const handleDeployAgent = async () => {
    console.log("handleDeployAgent")
    return await buildAgent(formData)
  }

  const handleUpdateAgent = async () => {
    console.log("handleUpdateAgent")
    if (initialAgent?.id) {
      return await modifyAgent(formData, initialAgent.id)
    }

    return { data: null, error: "Agent ID not found" }
  }

  const handlePrepareEvaluation = async ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => {
    console.log("handlePrepareEvaluation")

    const buildData = {
      ...formData,
      postRate: postRate ?? formData.postRate,
    }

    const result = await prepareEvaluation(buildData)

    if (result.error) {
      toast({
        title: "Evaluation Error",
        description: result.error,
      })
      return { data: [], error: result.error }
    }

    setEvaluationPosts(result.data)

    toast({
      title: "Evaluation Prepared",
      description:
        "Your agent has been prepared for evaluation and is ready for review.",
    })

    return { data: result.data, error: null }
  }

  const handleEvaluatePosts = async (evaluation: CharacterEvaluation) => {
    console.log("handleEvaluatePosts")

    const result = await evaluatePost(evaluation, formData)

    if (result.error) {
      toast({
        title: "Evaluation Error",
        description: result.error,
      })
      return { data: [], error: result.error }
    }

    setEvaluationPosts(result.data)

    toast({
      title: "Evaluation Completed",
      description:
        "Your agent has been re-evaluated and is ready for your review.",
    })

    return { data: result.data, error: null }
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

        // Build
        handleDeployAgent,
        handleUpdateAgent,

        // Evaluation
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
