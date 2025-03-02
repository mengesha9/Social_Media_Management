import {
  modifyAgentData,
  templateData,
  testPost2Generation,
  testPostsGeneration,
} from "../constants"
import { BuildSchema, EvalPost, ScrapingBody } from "../types"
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

export const generateEvaluationPosts: () => Promise<{
  status: number
  data: Partial<EvalPost>[]
  error?: string
}> = async () => {
  try {
    const response = await new Promise<Partial<EvalPost>[]>((resolve) => {
      setTimeout(() => {
        resolve(testPostsGeneration)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error generating evaluation posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: [],
      error: String(error),
    }
  }
}

export const onAuth: () => Promise<{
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
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const onScrape: (body: ScrapingBody) => Promise<{
  status: number
  data: null
  error?: string
}> = async (body) => {
  console.log("Scraping: ", body)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const regenerateEvaluationPosts: (characterId?: string) => Promise<{
  status: number
  data: Partial<EvalPost>[]
  error?: string
}> = async (characterId) => {
  console.log("Regenerating evaluation posts: ", characterId)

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

type SocialSchemaFetch = {
  username: string
  password: string
  email: string
}

export const authenticateAccount: (
  username: string,
  password: string,
  email: string
) => Promise<{
  status: number
  data: SocialSchemaFetch
  error?: string
}> = async (username, password, email) => {
  try {
    const response = await new Promise<SocialSchemaFetch>((resolve) => {
      setTimeout(() => {
        resolve({ username, password, email })
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: {} as SocialSchemaFetch,
      error: String(error),
    }
  }
}

export const scrapeXProfile: (username: string) => Promise<{
  status: number
  data: null
  error?: string
}> = async (username) => {
  console.log("Scraping X profile: ", username)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const scrapeWebsite: (urls: string[]) => Promise<{
  status: number
  data: null
  error?: string
}> = async (urls) => {
  console.log("Scraping website: ", urls)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const scrapeCompetitors: (urls: string[]) => Promise<{
  status: number
  data: null
  error?: string
}> = async (urls) => {
  console.log("Scraping competitors: ", urls)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const generateCharacter: (values: BuildSchema) => Promise<{
  status: number
  data: null
  error?: string
}> = async (values) => {
  console.log("Generating character: ", values)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
}

export const buildAgent: (values: BuildSchema) => Promise<{
  status: number
  data: null
  error?: string
}> = async (values) => {
  console.log("Building agent: ", values)

  try {
    const response = await new Promise<null>((resolve) => {
      setTimeout(() => {
        resolve(null)
      }, 1000)
    })
    return { status: HttpStatusCode.OK, data: response }
  } catch (error) {
    console.error("Error fetching posts:", error)
    return {
      status: HttpStatusCode.INTERNAL_SERVER_ERROR,
      data: null,
      error: String(error),
    }
  }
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
