import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/context/auth-provider"
import { FetchedAgent } from "@/lib/constants/agent-data"

interface FirestoreAgent {
  agentId: string
  character: {
    buildStep: number
    authData: {
      data: Record<string, any>
      isComplete: boolean
    }
    data: {
      name: string
      topics: string[]
      adjectives: string[]
      style: {
        all: string[]
        chat: string[]
        post: string[]
      }
      modelProvider: string
      settings: {
        model: string
        TWITTER_USERNAME: string
        TWITTER_PASSWORD: string
        TWITTER_EMAIL: string
        POST_INTERVAL_MIN: string
        POST_INTERVAL_MAX: string
      }
      bio: string[]
      lore: string[]
      knowledge: string[]
      messageExamples: any[]
      postExamples: string[]
    }
  }
  createdAt: number
  updatedAt: number
  status: {
    active: boolean
    lastActive: string
  }
}

/**
 * Custom hook to fetch a list of agents for the current user from Firebase.
 *
 * @returns {object} - The query object containing agents data, loading state, and error state.
 */
export const useAgents = () => {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  console.log("user", user)
  const query = useQuery({
    queryKey: ["agents", user?.uid],
    queryFn: async () => {
      if (!user?.uid) {
        return []
      }

      const response = await fetch(
        "http://agents.localhost.com:8080/user/agents",
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.uid,
          },
        }
      )

      console.log("response", response)
      if (!response.ok) {
        throw new Error("Failed to fetch agents")
      }

      const agents = (await response.json()) as FirestoreAgent[]

      const fetchedAgents: FetchedAgent[] = agents.map((agent) => ({
        id: agent.agentId,
        agentId: agent.agentId,
        name: agent.character.data.name,
        label: "AI Agent",
        status: {
          active: agent.status.active,
          lastActive: new Date(agent.status.lastActive),
          healthCheck: new Date(agent.status.lastActive),
          platformStatus: {},
          runningState: agent.status.active ? "running" : "stopped",
          platforms: ["x"],
        },
        description: agent.character.data.bio?.[0] || "AI Agent",
        topics: agent.character.data.topics,
        adjectives: agent.character.data.adjectives,
        style: agent.character.data.style,
        modelProvider: agent.character.data.modelProvider,
        settings: agent.character.data.settings,
        bio: agent.character.data.bio,
        lore: agent.character.data.lore,
        knowledge: agent.character.data.knowledge,
        messageExamples: agent.character.data.messageExamples,
        postExamples: agent.character.data.postExamples,
      }))

      return fetchedAgents
    },
    enabled: !!user?.uid,
    staleTime: 30000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  })

  return {
    ...query,
    removeAgent: (agentId: string) => {
      const currentData = queryClient.getQueryData<FetchedAgent[]>([
        "agents",
        user?.uid,
      ])
      if (!currentData) return

      queryClient.setQueryData<FetchedAgent[]>(
        ["agents", user?.uid],
        currentData.filter((agent) => agent.agentId !== agentId)
      )
    },
  }
}
