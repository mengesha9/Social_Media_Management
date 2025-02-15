"use client"

import { LOCAL } from "@/lib/constants/agent-data"
import { useEffect, useReducer } from "react"

// AUTHENTICATION DATA

export type AuthDataType = {
  username: string
  password: string
  email: string
}

export type AuthData = {
  isComplete: boolean
  data: AuthDataType
}

const defaultAuthData: AuthData = {
  isComplete: false,
  data: {
    username: "",
    password: "",
    email: "",
  },
}

// BACKGROUND DATA

export type BackgroundDataType = {
  linkedIn: string
  website: string
}

export type BackgroundData = {
  isComplete: boolean
  data: BackgroundDataType
}

const defaultBackgroundData: BackgroundData = {
  isComplete: false,
  data: {
    linkedIn: "",
    website: "",
  },
}

// PROFILE DATA

export type ProfileDataType = {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
}

export type ProfileData = {
  isComplete: boolean
  data: ProfileDataType
}

const defaultProfileData: ProfileData = {
  isComplete: false,
  data: {
    name: "",
    bio: [],
    system: "",
    lore: [],
    postExamples: [],
  },
}

// VOICE DATA

export type VoiceDataType = {
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: string[]
  template: boolean
  terms: boolean
}

export type VoiceData = {
  isComplete: boolean
  data: VoiceDataType
}

const defaultVoiceData: VoiceData = {
  isComplete: false,
  data: {
    adjectives: [],
    knowledge: [],
    topics: [],
    style: [],
    template: false,
    terms: false,
  },
}

// ADVANCE DATA

export enum Model {
  CLAUDE_3_OPUS = "claude-3-opus-20240229",
  CLAUDE_3_SONNET = "claude-3-sonnet-20240229",
}

export type AdvanceDataType = {
  model: string
  suggestedReplies: boolean
  postRange: { min: number; max: number }
}

export type AdvanceData = {
  isComplete: boolean
  data: AdvanceDataType
}

const defaultAdvanceData: AdvanceData = {
  isComplete: false,
  data: {
    model: Model.CLAUDE_3_SONNET,
    suggestedReplies: false,
    postRange: { min: 1, max: 100 },
  },
}

// AGENT STATE

export type FetchAgentState = {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  settings: {
    model: string
    TWITTER_USERNAME: string
    TWITTER_PASSWORD: string
    TWITTER_EMAIL: string
    POST_INTERVAL_MIN: string
    POST_INTERVAL_MAX: string
  }
  linkedIn: string
  website: string
  character?: {
    authData: {
      isComplete: boolean
    }
  }
}

export type AgentState = {
  buildStep: number
  authData: AuthData
  backgroundData: BackgroundData
  profileData: ProfileData
  voiceData: VoiceData
  advanceData: AdvanceData
  mode: "build" | "edit"
}

type Action =
  | { type: "SET_DEFAULT_STATE"; payload: AgentState }
  | { type: "UPDATE_STATE"; payload: Partial<AgentState> }
  | { type: "RESET_STATE" }

const initialState: AgentState = {
  buildStep: 0,
  authData: defaultAuthData,
  backgroundData: defaultBackgroundData,
  profileData: defaultProfileData,
  voiceData: defaultVoiceData,
  advanceData: defaultAdvanceData,
  mode: "build",
}

const reducer = (state: AgentState, action: Action): AgentState => {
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
      return initialState
    default:
      return state
  }
}

interface UseAgentProps {
  mode: "build" | "edit"
  defaultState?: FetchAgentState
}

export const useAgent = ({ mode, defaultState }: UseAgentProps) => {
  const [state, dispatch] = useReducer(reducer, { ...initialState, mode })

  useEffect(() => {
    console.log("(Agent) State: ", state)
  }, [state])

  useEffect(() => {
    const savedState = localStorage.getItem(LOCAL.AGENT_STATE)
    if (savedState && mode === "build") {
      dispatch({ type: "SET_DEFAULT_STATE", payload: JSON.parse(savedState) })
    } else if (mode === "edit") {
      if (!defaultState) {
        dispatch({ type: "SET_DEFAULT_STATE", payload: initialState })
        return
      }

      console.log("Transforming defaultState:", defaultState)

      // Transform the flat agent data into the form state structure
      const fetchedState: AgentState = {
        mode: "edit",
        buildStep: 0,
        authData: {
          isComplete: defaultState?.character?.authData?.isComplete ?? true,
          data: {
            username: defaultState?.settings?.TWITTER_USERNAME || "",
            password: defaultState?.settings?.TWITTER_PASSWORD || "",
            email: defaultState?.settings?.TWITTER_EMAIL || "",
          },
        },
        backgroundData: {
          isComplete: defaultState?.character?.authData?.isComplete ?? true,
          data: {
            linkedIn: defaultState?.linkedIn || "",
            website: defaultState?.website || "",
          },
        },
        profileData: {
          isComplete: defaultState?.character?.authData?.isComplete ?? true,
          data: {
            name: defaultState?.name || "",
            bio: defaultState?.bio || [],
            system: defaultState?.system || "",
            lore: defaultState?.lore || [],
            postExamples: defaultState?.postExamples || [],
          },
        },
        voiceData: {
          isComplete: defaultState?.character?.authData?.isComplete ?? true,
          data: {
            adjectives: defaultState?.adjectives || [],
            knowledge: defaultState?.knowledge || [],
            topics: defaultState?.topics || [],
            style: defaultState?.style?.all || [],
            template: false,
            terms: true,
          },
        },
        advanceData: {
          isComplete: defaultState?.character?.authData?.isComplete ?? true,
          data: {
            model: defaultState?.settings?.model || Model.CLAUDE_3_SONNET,
            suggestedReplies: false,
            postRange: {
              min: parseInt(defaultState?.settings?.POST_INTERVAL_MIN || "1"),
              max: parseInt(defaultState?.settings?.POST_INTERVAL_MAX || "100"),
            },
          },
        },
      }

      console.log("Transformed state:", fetchedState)
      initState(fetchedState)
    }
  }, [mode, defaultState])

  const initState = (state: AgentState) => {
    dispatch({ type: "SET_DEFAULT_STATE", payload: state })
  }

  const updateState = <K extends keyof AgentState>(
    key: K,
    value: AgentState[K]
  ) => {
    dispatch({ type: "UPDATE_STATE", payload: { [key]: value, mode } })
  }

  const resetState = () => {
    dispatch({ type: "RESET_STATE" })
  }

  const setDefaultState = (state: AgentState) => {
    dispatch({ type: "SET_DEFAULT_STATE", payload: state })
  }

  const checkProgress = () => {
    const steps = 5 // authData, profileData, voiceData, advanceData, backgroundData
    const completedSteps = [
      state.authData.isComplete,
      state.backgroundData.isComplete,
      state.profileData.isComplete,
      state.voiceData.isComplete,
      state.advanceData.isComplete,
    ].filter(Boolean).length

    return { steps, completedSteps }
  }

  // Transform the form state into the API format
  const getFinalState = () => {
    const { authData, backgroundData, profileData, voiceData, advanceData } =
      state

    // First create the agent data that will be sent to both Firebase and Go API
    const agentData = {
      name: profileData.data.name,
      clients: ["twitter"],
      plugins: [],
      topics: voiceData.data.topics,
      system: profileData.data.system,
      adjectives: voiceData.data.adjectives,
      style: {
        all: voiceData.data.style,
        chat: [],
        post: [],
      },
      modelProvider: "together",
      settings: {
        model: advanceData.data.model,
        TWITTER_USERNAME: authData.data.username,
        TWITTER_PASSWORD: authData.data.password,
        TWITTER_EMAIL: authData.data.email,
        POST_INTERVAL_MIN: advanceData.data.postRange.min.toString(),
        POST_INTERVAL_MAX: advanceData.data.postRange.max.toString(),
      },
      bio: profileData.data.bio,
      lore: profileData.data.lore,
      knowledge: voiceData.data.knowledge,
      messageExamples: [],
      postExamples: profileData.data.postExamples,
      // Include background data in the agent configuration
      linkedIn: backgroundData.data.linkedIn || "",
      website: backgroundData.data.website || "",
    }

    // Return the complete state including the agent data
    return {
      buildStep: state.buildStep,
      authData: state.authData,
      backgroundData: state.backgroundData,
      profileData: state.profileData,
      voiceData: state.voiceData,
      advanceData: state.advanceData,
      mode: state.mode,
      data: agentData,
    }
  }

  return {
    buildStep: state.buildStep,
    authData: state.authData,
    backgroundData: state.backgroundData,
    profileData: state.profileData,
    voiceData: state.voiceData,
    advanceData: state.advanceData,
    finalState: getFinalState(),
    updateState,
    resetState,
    setDefaultState,
    checkProgress,
  }
}
