"use client"

import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { ReactNode, createContext, useContext, useState } from "react"

type AgentContextType = {
  agent: InferSelectModel<typeof elizaAgentTable> | null
  user: InferSelectModel<typeof usersTable> | null
}

const AgentContext = createContext<AgentContextType>({
  agent: null,
  user: null,
})

export const useAgent = () => {
  const context = useContext(AgentContext)
  if (!context) {
    throw new Error("useAgent must be used within an AgentProvider")
  }
  return context
}

type InitialData = {
  agent: InferSelectModel<typeof elizaAgentTable> | null
  user: InferSelectModel<typeof usersTable> | null
}

export default function AgentProvider({
  children,
  initialData,
}: {
  children: ReactNode
  initialData?: InitialData
}) {
  console.log("Initial Data: ", initialData)

  const [agent] = useState<InferSelectModel<typeof elizaAgentTable> | null>(
    initialData?.agent || null
  )
  const [user] = useState<InferSelectModel<typeof usersTable> | null>(
    initialData?.user || null
  )

  const value = {
    agent,
    user,
  }

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}
