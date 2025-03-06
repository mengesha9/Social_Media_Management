import { agentData, templateData } from "../constants"
import {
  BuildSchema,
  CharacterEvaluation,
  EvaluationPost,
  EvaluationData,
} from "../types"
import { HttpStatusCode } from "../enums"
import { User } from "@supabase/supabase-js"

type BuildActionFunctions = {
  getAgent: (
    agentId: string,
    user: User
  ) => Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }>
  getTemplate: (
    templateId: string,
    user: User
  ) => Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }>
  onScrape: (body: BuildSchema) => Promise<{
    status: number
    data?: BuildSchema | string
    error?: string
  }>
  onEvaluateCharacter: (body: BuildSchema) => Promise<{
    status: number
    data?: string
    error?: string
  }>
  onEvaluatePosts: (characterId: string) => Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }>
  onRevalidateCharacter: (
    characterId: string,
    feedback: CharacterEvaluation
  ) => Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }>
  onDeploy: (
    body: BuildSchema,
    user: User,
    mode: "build" | "clone" | "modify"
  ) => Promise<{
    status: number
    data?: string
    error?: string
  }>
}

export const buildAction: BuildActionFunctions = {
  getAgent: async (
    agentId: string,
    user: User
  ): Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }> => {
    console.log("Getting agent: ", agentId)
    console.log("User: ", user)

    // TODO: Get the agent

    // TODO: Refactor the data to match the build schema

    return {
      status: HttpStatusCode.OK,
      data: agentData as BuildSchema,
    }
  },
  getTemplate: async (
    templateId: string,
    user: User
  ): Promise<{
    status: number
    data?: BuildSchema
    error?: string
  }> => {
    console.log("Getting template: ", templateId)
    console.log("User: ", user)

    // TODO: Get the template

    // TODO: Refactor the data to match the build schema

    // TODO: Return the data

    return {
      status: HttpStatusCode.OK,
      data: templateData as BuildSchema,
    }
  },
  onScrape: async (
    body: BuildSchema
  ): Promise<{
    status: number
    data?: BuildSchema | string
    error?: string
  }> => {
    try {
      console.log("Scraping body: ", body)

      // TODO: Scrape the data (provide the username or the website / inspiration urls)

      // TODO: Refactor the data to match the build schema

      // TODO: Return the data

      return {
        status: HttpStatusCode.OK,
        data: agentData,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onEvaluateCharacter: async (
    body: BuildSchema
  ): Promise<{
    status: number
    data?: string
    error?: string
  }> => {
    const evaluationData: EvaluationData = {
      name: body.name,
      bio: body.bio,
      system: body.system,
      lore: body.lore,
      postExamples: body.postExamples,
      messageExamples: body.messageExamples,
      adjectives: body.adjectives,
      knowledge: body.knowledge,
      topics: body.topics,
      styleAll: body.styleAll,
      stylePost: body.stylePost,
      styleChat: body.styleChat,
      model: body.model,
    }

    try {
      const characterResponse = await fetch("/api/character/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(evaluationData),
      })

      if (!characterResponse.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to create character",
        }
      }

      const characterData = await characterResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: characterData.characterId,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onEvaluatePosts: async (
    characterId: string
  ): Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }> => {
    try {
      const postsResponse = await fetch("/api/character/eval", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ characterId }),
      })

      if (!postsResponse.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to generate posts",
        }
      }

      const postsData = await postsResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: postsData,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onRevalidateCharacter: async (
    characterId: string,
    feedback: CharacterEvaluation
  ): Promise<{
    status: number
    data?: EvaluationPost[]
    error?: string
  }> => {
    try {
      const response = await fetch("/api/character/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ characterId, feedback }),
      })

      if (!response.ok) {
        return {
          status: HttpStatusCode.BAD_REQUEST,
          error: "Failed to update character",
        }
      }

      const updatedPosts = await response.json()

      return {
        status: HttpStatusCode.OK,
        data: updatedPosts,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        error: String(error),
      }
    }
  },
  onDeploy: async (
    body: BuildSchema,
    user: User,
    mode: "build" | "clone" | "modify"
  ): Promise<{
    status: number
    data?: string
    error?: string
  }> => {
    console.log("Deploying agent: ", body)
    console.log("User: ", user)
    console.log("Mode: ", mode)

    // TODO: Deploy the agent based on the mode (update, clone, build)

    // TODO: Return the agent id

    return {
      status: HttpStatusCode.OK,
      data: "",
    }
  },
}
