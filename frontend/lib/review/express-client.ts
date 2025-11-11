import "server-only"

import { getPrivateEnv } from "@/utils/getPrivateEnv"

type ExpressResponse<T> = {
  ok: boolean
  status: number
  body: T | null
}

const expressApiUrl = getPrivateEnv("EXPRESS_API_URL")
const expressSecret = getPrivateEnv("EXPRESS_SECRET")

async function callExpress<T>(
  path: string,
  init?: RequestInit,
): Promise<ExpressResponse<T>> {
  if (!expressApiUrl || !expressSecret) {
    throw new Error("EXPRESS_API_URL or EXPRESS_SECRET is not configured")
  }

  const response = await fetch(`${expressApiUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Express-Secret": expressSecret,
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  })

  let body: T | null = null
  try {
    body = (await response.json()) as T
  } catch {
    body = null
  }

  return {
    ok: response.ok,
    status: response.status,
    body,
  }
}

type ReviewLinkResponse = {
  success: boolean
  reviewLink?: unknown
  error?: string
  status?: string
}

type FeedbackResponse = {
  success: boolean
  feedback?: unknown
  error?: string
}

type AgentReviewLinksResponse = {
  success: boolean
  reviewLinks?: unknown
  totalCount?: number
  page?: number
  limit?: number
  hasNextPage?: boolean
  error?: string
}

type CreateReviewerLinkResponse = {
  success: boolean
  reviewLink?: unknown
  token?: string
  error?: string
}

export async function fetchReviewLinkByToken(token: string) {
  return callExpress<ReviewLinkResponse>(`/review/token/${token}`, {
    method: "GET",
  })
}

export async function submitReviewFeedback(
  token: string,
  payload: Record<string, unknown>,
) {
  return callExpress<FeedbackResponse>(`/review/token/${token}/feedback`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function approveReviewAction(token: string, payload: Record<string, unknown>) {
  return callExpress<FeedbackResponse>(`/review/token/${token}/approve`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function rejectReviewAction(token: string, payload: Record<string, unknown>) {
  return callExpress<FeedbackResponse>(`/review/token/${token}/reject`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function fetchAgentReviewLinks(
  agentId: string,
  params?: {
    limit?: number
    page?: number
    status?: string
    search?: string
  },
) {
  const searchParams = new URLSearchParams()

  if (typeof params?.limit === "number") {
    searchParams.set("limit", String(params.limit))
  }

  if (typeof params?.page === "number") {
    searchParams.set("page", String(params.page))
  }

  if (params?.status) {
    searchParams.set("status", params.status)
  }

  if (params?.search) {
    searchParams.set("search", params.search)
  }

  const queryString = searchParams.toString()

  return callExpress<AgentReviewLinksResponse>(
    `/review/agents/${agentId}/links${queryString ? `?${queryString}` : ""}`,
    {
      method: "GET",
    },
  )
}

export async function createReviewerLink(
  payload: Record<string, unknown>,
) {
  return callExpress<CreateReviewerLinkResponse>(`/review/links/reviewer`, {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function revokeReviewerLink(reviewLinkId: string) {
  return callExpress<{ success: boolean; error?: string }>(`/review/links/${reviewLinkId}/revoke`, {
    method: "POST",
  })
}

