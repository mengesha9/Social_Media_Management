import {
  modifyAgentData,
  templateData,
  testPost2Generation,
  testPostsGeneration,
} from "../constants"
import { BuildSchema, EvalPost } from "../types"
import { HttpStatusCode } from "../enums"

export const generateEvaluationPosts: (
  characterId?: string
) => Promise<{ status: number; data: EvalPost[]; error?: string }> = async (
  characterId
) => {
  try {
    const response = await new Promise<EvalPost[]>((resolve) => {
      setTimeout(() => {
        resolve(testPostsGeneration as EvalPost[])
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const regenerateEvaluationPosts: (characterId?: string) => Promise<{
  status: number
  data: Partial<EvalPost>[]
  error?: string
}> = async (characterId) => {
  try {
    const response = await new Promise<Partial<EvalPost>[]>((resolve) => {
      setTimeout(() => {
        resolve(testPost2Generation as Partial<EvalPost>[])
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const authenticateAccount: (
  username: string,
  password: string,
  email: string
) => Promise<{ status: number; data: any; error?: string }> = async (
  username,
  password,
  email
) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const scrapeXProfile: (username: string) => Promise<{
  status: number
  data: any
  error?: string
}> = async (username) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const scrapeWebsite: (urls: string[]) => Promise<{
  status: number
  data: any
  error?: string
}> = async (urls) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const scrapeCompetitors: (urls: string[]) => Promise<{
  status: number
  data: any
  error?: string
}> = async (urls) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const generateCharacter: (values: BuildSchema) => Promise<{
  status: number
  data: any
  error?: string
}> = async (values) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const buildAgent: (values: BuildSchema) => Promise<{
  status: number
  data: any
  error?: string
}> = async (values) => {
  try {
    const response = await new Promise<any>((resolve) => {
      setTimeout(() => {
        resolve({})
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const getAgent: (agentId: string) => Promise<{
  status: number
  data: BuildSchema
  error?: string
}> = async (agentId) => {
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
