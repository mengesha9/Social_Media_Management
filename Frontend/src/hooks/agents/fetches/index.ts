import { modifyAgentData, templateData } from "../constants"
import {
  BuildSchema,
  CharacterEvaluation,
  EvaluationPost,
  EvaluationData,
} from "../types"
import { HttpStatusCode } from "../enums"

export const fetchData: () => Promise<{
  status: number
  data: null
  error?: string
}> = async () => {
  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const buildAction = {
  onEvaluateCharacter: async (
    body: BuildSchema
  ): Promise<{
    status: number
    data: string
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
      const characterResponse = await fetch(
        "http://localhost:3000/api/character/create",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(evaluationData),
        }
      )

      if (!characterResponse.ok) {
        throw new Error("Failed to create character")
      }

      const characterData = await characterResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: characterData.characterId,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        data: "",
        error: String(error),
      }
    }
  },
  onEvaluatePosts: async (
    characterId: string
  ): Promise<{
    status: number
    data: EvaluationPost[]
    error?: string
  }> => {
    try {
      const postsResponse = await fetch(
        "http://localhost:3000/api/character/eval",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ characterId }),
        }
      )

      if (!postsResponse.ok) {
        throw new Error("Failed to generate posts")
      }

      const postsData = await postsResponse.json()

      return {
        status: HttpStatusCode.OK,
        data: postsData,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        data: [],
        error: String(error),
      }
    }
  },
  onRevalidateCharacter: async (
    characterId: string,
    feedback: CharacterEvaluation
  ): Promise<{
    status: number
    data: CharacterData
    error?: string
  }> => {
    try {
      const response = await fetch(
        "http://localhost:3000/api/character/update",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ characterId, feedback }),
        }
      )

      if (!response.ok) {
        throw new Error("Failed to update character")
      }

      const updatedCharacter = await response.json()

      return {
        status: HttpStatusCode.OK,
        data: updatedCharacter,
      }
    } catch (error) {
      return {
        status: HttpStatusCode.INTERNAL_SERVER_ERROR,
        data: {} as CharacterData,
        error: String(error),
      }
    }
  },
}

export const getAgent: (agentId: string) => Promise<{
  status: number
  data: BuildSchema
  error?: string
}> = async (agentId) => {
  console.log("Getting agent: ", agentId)

  try {
    const response = await new Promise<BuildSchema>((resolve) => {
      setTimeout(() => {
        resolve({ ...modifyAgentData })
      }, 1000)
    })
    return {
      status: HttpStatusCode.OK,
      data: response,
    }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: {} as BuildSchema,
      error: String(error),
    }
  }
}

export const getTemplate: (templateId: string) => Promise<{
  status: number
  data: BuildSchema
  error?: string
}> = async (templateId) => {
  console.log("Getting template: ", templateId)

  try {
    const response = await new Promise<BuildSchema>((resolve) => {
      setTimeout(() => {
        resolve({ ...templateData })
      }, 1000)
    })
    return {
      status: HttpStatusCode.OK,
      data: response,
    }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: {} as BuildSchema,
      error: String(error),
    }
  }
}
