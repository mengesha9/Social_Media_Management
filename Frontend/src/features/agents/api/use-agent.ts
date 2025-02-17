import { useQuery } from "@tanstack/react-query"
import { createClient } from "@/lib/utils/supabase/client"
import { FetchedAgent } from "@/lib/types/agent"

interface UseAgentDataProps {
  id: string
}

/**
 * Custom hook to fetch agent data based on agentId.
 */
export const useAgentData = ({ id }: UseAgentDataProps) => {
  const query = useQuery({
    queryKey: ["agent", id],
    queryFn: async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user?.id) {
        return null
      }

      // Fetch agent data from Supabase
      const { data: agent, error } = await supabase
        .from("agent_data")
        .select(
          `
          *,
          agent_auth (*),
          agent_behavior_limits (*),
          agent_background_data (*)
        `
        )
        .eq("id", id)
        .single()

      if (error) throw error

      // Transform database record into FetchedAgent format
      const fetchedAgent: FetchedAgent = {
        id: agent.id,
        agentId: agent.id,
        name: agent.name,
        label: "AI Agent",
        status: {
          active: agent.status?.active ?? false,
          lastActive: new Date(agent.status?.lastActive || Date.now()),
          healthCheck: new Date(agent.status?.lastActive || Date.now()),
          platformStatus: {},
          runningState: agent.status?.active ? "running" : "stopped",
          platforms: ["x"],
        },
        description: "AI Agent",
        topics: [],
        adjectives: [],
        style: {
          all: [],
          chat: [],
          post: [],
        },
        modelProvider: agent.modelProvider,
        settings: {
          model: agent.voiceModel,
          TWITTER_USERNAME: agent.agent_auth?.twitter?.username || "",
          TWITTER_PASSWORD: agent.agent_auth?.twitter?.password || "",
          TWITTER_EMAIL: agent.agent_auth?.twitter?.email || "",
          POST_INTERVAL_MIN:
            agent.agent_behavior_limits?.twitter?.minPostsPerDay?.toString() ||
            "1",
          POST_INTERVAL_MAX:
            agent.agent_behavior_limits?.twitter?.maxPostsPerDay?.toString() ||
            "100",
        },
        bio: [],
        lore: [],
        knowledge: [],
        messageExamples: [],
        postExamples: [],
        linkedIn: agent.agent_background_data?.linkedIn || "",
        website: agent.agent_background_data?.website || "",
        system: "",
      }

      return fetchedAgent
    },
    enabled: !!id,
  })

  return query
}
