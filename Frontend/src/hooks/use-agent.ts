"use client"

import { LOCAL } from "@/lib/constants/agent-data"
import { useEffect, useReducer } from "react"
import { createClient } from "@/lib/utils/supabase/client"
import { useQuery } from "@tanstack/react-query"
import type {
  AgentState as AgentStateType,
  FetchedAgent,
  CharacterSchema,
} from "@/lib/types/agent"
import { initialAgentState, Model } from "@/lib/types/agent"
import { characterSchemaToAgentState } from "@/lib/utils/agent-transforms"

type Action =
  | { type: "SET_DEFAULT_STATE"; payload: AgentStateType }
  | { type: "UPDATE_STATE"; payload: Partial<AgentStateType> }
  | { type: "RESET_STATE" }

const reducer = (state: AgentStateType, action: Action): AgentStateType => {
  switch (action.type) {
    case "SET_DEFAULT_STATE":
      return action.payload
    case "UPDATE_STATE":
      const newState = { ...state, ...action.payload }
      if (action.payload.mode === "build") {
        localStorage.setItem(LOCAL.AGENT_STATE, JSON.stringify(newState))
      }
      return newState
    case "RESET_STATE":
      localStorage.removeItem(LOCAL.AGENT_STATE)
      return initialAgentState
    default:
      return state
  }
}

interface UseAgentProps {
  mode: "build" | "edit"
  defaultState?: FetchedAgent
  agentId?: string
}

export const useAgent = ({ mode, defaultState, agentId }: UseAgentProps) => {
  const [state, dispatch] = useReducer(reducer, { ...initialAgentState, mode })
  const supabase = createClient()

  // Fetch agent data from Supabase if in edit mode
  const { data: agentData, isLoading } = useQuery({
    queryKey: ["agent", agentId],
    queryFn: async () => {
      if (!agentId) return null

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return null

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
        .eq("id", agentId)
        .single()

      if (error) throw error
      return agent
    },
    enabled: !!agentId && mode === "edit",
  })

  useEffect(() => {
    if (mode === "build") {
      const savedState = localStorage.getItem(LOCAL.AGENT_STATE)
      if (savedState) {
        dispatch({ type: "SET_DEFAULT_STATE", payload: JSON.parse(savedState) })
      }
    } else if (agentData && defaultState) {
      const characterData: CharacterSchema = {
        name: agentData.name || "",
        plugins: [],
        clients: ["twitter"],
        modelProvider: agentData.modelProvider || "together",
        settings: {
          secrets: {
            TWITTER_USERNAME: agentData.agent_auth?.twitter?.username || "",
            TWITTER_PASSWORD: agentData.agent_auth?.twitter?.password || "",
            TWITTER_EMAIL: agentData.agent_auth?.twitter?.email || "",
            POST_INTERVAL_MIN:
              agentData.agent_behavior_limits?.twitter?.minPostsPerDay?.toString() ||
              "1",
            POST_INTERVAL_MAX:
              agentData.agent_behavior_limits?.twitter?.maxPostsPerDay?.toString() ||
              "100",
          },
          voice: {
            model: agentData.voiceModel || Model.CLAUDE_3_SONNET,
          },
        },
        system: defaultState.system || "",
        bio: defaultState.bio || [],
        lore: defaultState.lore || [],
        messageExamples: [],
        postExamples: defaultState.postExamples || [],
        adjectives: defaultState.adjectives || [],
        topics: defaultState.topics || [],
        style: {
          all: defaultState.style?.all || [],
          chat: [],
          post: [],
        },
      }

      const transformedState = characterSchemaToAgentState(characterData, mode)
      dispatch({ type: "SET_DEFAULT_STATE", payload: transformedState })
    }
  }, [mode, agentData, defaultState])

  const updateState = <K extends keyof AgentStateType>(
    key: K,
    value: AgentStateType[K]
  ) => {
    dispatch({ type: "UPDATE_STATE", payload: { [key]: value, mode } })
  }

  const resetState = () => {
    dispatch({ type: "RESET_STATE" })
  }

  const checkProgress = () => {
    const steps = 5
    const completedSteps = [
      state.authData.isComplete,
      state.backgroundData.isComplete,
      state.profileData.isComplete,
      state.voiceData.isComplete,
      state.advanceData.isComplete,
    ].filter(Boolean).length

    return { steps, completedSteps }
  }

  return {
    buildStep: state.buildStep,
    authData: state.authData,
    backgroundData: state.backgroundData,
    profileData: state.profileData,
    voiceData: state.voiceData,
    advanceData: state.advanceData,
    isLoading,
    updateState,
    resetState,
    checkProgress,
  }
}
