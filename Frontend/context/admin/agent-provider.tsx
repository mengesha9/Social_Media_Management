"use client"

import { ProcessCollectionItem } from "@/types/collection"
import { elizaAgentTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { ReactNode, createContext, useContext, useState } from "react"

type AgentContextType = {
  agent: InferSelectModel<typeof elizaAgentTable> | null
  user: InferSelectModel<typeof usersTable> | null
  processes: ProcessCollectionItem[]
}

const AgentContext = createContext<AgentContextType>({
  agent: null,
  user: null,
  processes: [],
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
  processes: ProcessCollectionItem[]
}

export default function AgentProvider({
  children,
  initialData,
}: {
  children: ReactNode
  initialData?: InitialData
}) {
  const [agent] = useState<InferSelectModel<typeof elizaAgentTable> | null>(
    initialData?.agent || null
  )
  const [user] = useState<InferSelectModel<typeof usersTable> | null>(
    initialData?.user || null
  )
  const [processes] = useState<ProcessCollectionItem[]>(
    initialData?.processes || []
  )

  const value = {
    agent,
    user,
    processes,
  }

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>
}
