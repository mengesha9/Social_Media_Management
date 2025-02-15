import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@/context/auth-provider"
import { FetchedAgent } from "@/lib/constants/agent-data"

interface FirestoreAgent {
  agentId: string
  character: {
    buildStep: number
    authData: {
      data: {
        username: string
        password: string
        email: string
      }
      isComplete: boolean
    }
    backgroundData: {
      data: {
        linkedIn: string
        website: string
      }
      isComplete: boolean
    }
    profileData: {
      data: {
        name: string
        bio: string[]
        system: string
        lore: string[]
        postExamples: string[]
      }
      isComplete: boolean
    }
    voiceData: {
      data: {
        adjectives: string[]
        knowledge: string[]
        topics: string[]
        style: string[]
        template: boolean
        terms: boolean
      }
      isComplete: boolean
    }
    advanceData: {
      data: {
        model: string
        suggestedReplies: boolean
        postRange: {
          min: number
          max: number
        }
      }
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
      system: string
      linkedIn: string
      website: string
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
 * Custom hook to fetch agent data based on agentId.
 *
 * @param {object} params - The parameters object.
 * @param {string} params.id - The ID of the agent to fetch.
 * @returns {object} - The query object containing agent data, loading state, and error state.
 */
export const useAgent = ({ id }: { id: string }) => {
  const { user } = useAuth()

  const query = useQuery({
    queryKey: ["agent", id],
    queryFn: async () => {
      if (!user?.uid) {
        return null
      }

      const response = await fetch(
        `http://agents.localhost.com:8080/user/agent/${id}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.uid,
          },
        }
      )

      if (!response.ok) {
        throw new Error("Failed to fetch agent")
      }

      const agent = (await response.json()) as FirestoreAgent

      const fetchedAgent: FetchedAgent = {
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
        linkedIn: agent.character.data.linkedIn,
        website: agent.character.data.website,
        system: agent.character.data.system,
        character: {
          authData: {
            isComplete: agent.character.authData.isComplete,
          },
        },
      }

      return fetchedAgent
    },
    enabled: !!id && !!user?.uid,
  })

  return query
}
