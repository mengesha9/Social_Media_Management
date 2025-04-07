"use client"
import { fullAgentBuildSchema } from "@/schemas/build/build-schemas"
import { FullAgentInfo } from "@/types/agent"
import { UserInfo } from "@/types/user"
import { convertAgentToFormData } from "@/utils/build/convertAgentToFormData"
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
  handleStartScraping: () => void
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
