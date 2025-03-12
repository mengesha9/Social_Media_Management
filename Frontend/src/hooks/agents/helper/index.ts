import { StepNumber } from "../enums"
import { EvaluationPost, EvaluationPostEdit, MessageExample } from "../types"

export const getRoute = (
  step: StepNumber | number,
  path: string,
  params?: { [key: string]: string }[]
) => {
  return `${path}?step=${step}${
    params
      ? `&${params
          .map((param) =>
            Object.entries(param)
              .map(([key, value]) => `${key}=${value}`)
              .join("&")
          )
          .join("&")}`
      : ""
  }`
}

export const getBuildRoute = (
  mode: "build" | "clone" | "modify",
  step: StepNumber,
  path: string,
  templateId?: string,
  agentId?: string
) => {
  if (mode === "clone") {
    return getRoute(step, path, [{ templateId: templateId || "" }])
  } else if (mode === "modify") {
    return getRoute(step, path, [{ agentId: agentId || "" }])
  } else {
    return getRoute(step, path)
  }
}

export const formatEvaluationPosts = (
  posts: EvaluationPost[]
): EvaluationPostEdit[] => {
  return posts.map((post, index) => ({
    id: index.toString(),
    content: post.content || "",
    tone: post.tone || "",
    purpose: post.purpose || "",
    styleTechniques: post.styleTechniques || "",
  }))
}

export const transformMessageExamples = ({
  messageExamples,
  agentName,
}: {
  messageExamples: MessageExample[]
  agentName: string
}): MessageExample[] => {
  const isValidValues =
    Array.isArray(messageExamples) && messageExamples.length > 0

  if (!isValidValues) {
    return []
  }

  const newMessageExamples = []

  for (const [index, example] of messageExamples.entries()) {
    const user = index % 2 === 0 ? "community_member" : agentName

    let content = ""

    if (typeof example === "string") {
      content = example
    } else if (example && typeof example === "object") {
      if (typeof example.content === "string") {
        content = example.content
      } else if (example.content && typeof example.content === "object") {
        const objContent = example.content as Record<string, unknown>
        if ("text" in objContent) {
          content = String(objContent.text)
        } else {
          content = JSON.stringify(objContent)
        }
      } else if (example.content) {
        content = String(example.content)
      }
    }

    newMessageExamples.push({
      user: user,
      content: content,
    })
  }

  return newMessageExamples
}

export const prepareMessageExamples = ({
  messageExamples,
  agentName,
}: {
  messageExamples: MessageExample[]
  agentName: string
}): MessageExample[] => {
  if (!Array.isArray(messageExamples) || messageExamples.length === 0) {
    return []
  }

  return messageExamples.map((example, index) => {
    const user = index % 2 === 0 ? "community_member" : agentName

    let content = ""
    if (typeof example === "string") {
      content = example
    } else if (example && typeof example === "object") {
      if (typeof example.content === "string") {
        content = example.content
      } else if (
        example.content &&
        typeof example.content === "object" &&
        example.content !== null
      ) {
        const objContent = example.content as Record<string, unknown>
        if ("text" in objContent) {
          content = String(objContent.text)
        } else {
          content = JSON.stringify(objContent)
        }
      } else if (example.content) {
        content = String(example.content)
      }
    }

    return {
      user: user,
      content: content,
    }
  })
}
