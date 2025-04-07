"use client"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import { FullAgentInfo } from "@/types/agent"
import { buildAgent } from "@/utils/build/buildAgent"
import { convertAgentToFormData } from "@/utils/build/convertAgentToFormData"
import { modifyAgent } from "@/utils/build/modifyAgent"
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
  messageExamples: [],
  postRate: {
    min: 1,
    max: 10,
  },
} satisfies AgentBuildFormData

interface AgentBuildContextType {
  formData: AgentBuildFormData
  step: number
  setStep: (step: number) => void
  setFormData: React.Dispatch<React.SetStateAction<AgentBuildFormData>>
  mode: "build" | "edit"
  handleDeployAgent: ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => Promise<{ data: string | null; error: string | null }>
  handleUpdateAgent: ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => Promise<{ data: string | null; error: string | null }>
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
  const mode = initialAgent ? "edit" : "build"
  const [step, setStep] = useState<number>(mode === "build" ? 1 : 3)

  const handleDeployAgent = async ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => {
    const buildData = {
      ...formData,
      postRate,
    }

    console.log("handleDeployAgent")
    console.log(buildData)

    return await buildAgent(buildData)
  }

  const handleUpdateAgent = async ({
    postRate,
  }: {
    postRate: { min: number; max: number }
  }) => {
    const buildData = {
      ...formData,
      postRate,
    }

    console.log("handleUpdateAgent")
    console.log(buildData)

    if (initialAgent?.id) {
      return await modifyAgent(buildData, initialAgent.id)
    }

    return { data: null, error: "Agent not found" }
  }

  return (
    <AgentBuildContext.Provider
      value={{
        formData,
        step,
        setStep,
        setFormData,
        mode,
        handleDeployAgent,
        handleUpdateAgent,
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
