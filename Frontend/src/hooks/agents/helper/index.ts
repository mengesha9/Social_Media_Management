import { StepNumber } from "../enums"
import { EvaluationPost, EvaluationPostEdit } from "../types"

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
