import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createClient } from "@/lib/utils/supabase/client"
import { FetchedAgent } from "@/lib/types/agent"

/**
 * Custom hook to fetch a list of agents for the current user.
 * Uses Supabase for data fetching and React Query for caching.
 */
export const useAgents = () => {
  const queryClient = useQueryClient()
  const supabase = createClient()

  const query = useQuery({
    queryKey: ["agents"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user?.id) return []

      // Fetch agents with their related data in a single query
      const { data: agents, error } = await supabase
        .from("agent_data")
        .select(
          `
          *,
          agent_auth (*),
          agent_behavior_limits (*),
          agent_background_data (*)
        `
        )
        .eq("userId", user.id)

      if (error) throw error

      // Transform database records into FetchedAgent format
      const fetchedAgents: FetchedAgent[] = agents.map((agent) => ({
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
      }))

      return fetchedAgents
    },
    staleTime: 30000, // Data considered fresh for 30 seconds
    gcTime: 5 * 60 * 1000, // Keep unused data in cache for 5 minutes
    refetchOnWindowFocus: true,
    retry: 1,
  })

  return {
    ...query,
    removeAgent: (agentId: string) => {
      const currentData = queryClient.getQueryData<FetchedAgent[]>(["agents"])
      if (!currentData) return

      // Optimistically update the cache
      queryClient.setQueryData<FetchedAgent[]>(
        ["agents"],
        currentData.filter((agent) => agent.agentId !== agentId)
      )

      // Invalidate the query to trigger a refetch
      queryClient.invalidateQueries({ queryKey: ["agents"] })
    },
  }
}
