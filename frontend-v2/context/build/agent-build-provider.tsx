"use client"
import React, { createContext, useContext, useState } from "react"
import { UserInfo } from "@/types/user"
import { FullAgentInfo } from "@/types/agent"
import { z } from "zod"
import {
  fullAgentBuildSchema,
  partialAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { convertAgentToFormData } from "@/utils/build/convertAgentToFormData"

export type AgentBuildFormData = z.infer<typeof partialAgentBuildSchema>

const initialFormData = {
  name: "",
  clients: [],
  modelProvider: "openai",
  email: "",
  username: "",
  password: "",
  linkedin: null,
  website: null,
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
} satisfies AgentBuildFormData

interface AgentBuildContextType {
  user: UserInfo
  formData: AgentBuildFormData
  step: number
  setStep: (step: number) => void
  setFormData: (formData: AgentBuildFormData) => void
  handleStartScraping: () => void
}

const AgentBuildContext = createContext<AgentBuildContextType>(
  {} as AgentBuildContextType
)

interface AgentBuildProviderProps {
  children: React.ReactNode
  user: UserInfo
  initialAgent?: FullAgentInfo
}

export function AgentBuildProvider({
  children,
  user,
  initialAgent,
}: AgentBuildProviderProps) {
  const [formData, setFormData] = useState<AgentBuildFormData>(
    initialAgent ? convertAgentToFormData(initialAgent) : initialFormData
  )
  const [step, setStep] = useState<number>(1)

  console.log(formData)

  const handleStartScraping = async () => {
    // TODO: implement
    // hit start scraping endpoint
    // set step to loading ui
  }

  return (
    <AgentBuildContext.Provider
      value={{
        user,
        formData,
        step,
        setStep,
        setFormData,
        handleStartScraping,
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
