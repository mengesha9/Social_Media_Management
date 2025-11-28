"use client"

import {
  CALENDAR_AUTO_SCHEDULE_URL,
  CALENDAR_CLEAR_URL,
  CALENDAR_ENTRIES_URL,
  CALENDAR_ENTRY_APPROVE_URL,
  CALENDAR_ENTRY_REJECT_URL,
  CALENDAR_ENTRY_SCHEDULE_URL,
  CALENDAR_ENTRY_GENERATE_URL,
  CALENDAR_ENTRY_URL,
} from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { ActionInfo } from "@/types/agent"

type FetchCalendarEntriesParams = {
  agentId: string
  statuses?: string[]
  startDate?: Date
  endDate?: Date
  platform?: string
  types?: string[]
  limit?: number
  offset?: number
  includeCount?: boolean
}

type CalendarEntriesResponse = {
  actions: ActionInfo[]
  totalCount?: number
  count?: number
}

const normalizeAction = (action: ActionInfo): ActionInfo => {
  const toDate = (value: string | Date | null | undefined) => {
    if (!value) return null
    return value instanceof Date ? value : new Date(value)
  }

  return {
    ...action,
    postAt: action.postAt ? toDate(action.postAt) : null,
    createdAt: toDate(action.createdAt) ?? new Date(),
    updatedAt: toDate(action.updatedAt) ?? new Date(),
    flaggedAt: toDate(action.flaggedAt),
  }
}

export async function fetchCalendarEntries(
  params: FetchCalendarEntriesParams,
  options?: { signal?: AbortSignal },
): Promise<CalendarEntriesResponse> {
  const searchParams = new URLSearchParams({
    agentId: params.agentId,
  })

  if (params.statuses?.length) {
    searchParams.set("status", params.statuses.join(","))
  }

  if (params.startDate) {
    searchParams.set("startDate", params.startDate.toISOString())
  }

  if (params.endDate) {
    searchParams.set("endDate", params.endDate.toISOString())
  }

  if (params.platform) {
    searchParams.set("platform", params.platform)
  }

  if (params.types?.length) {
    searchParams.set("type", params.types.join(","))
  }

  if (typeof params.limit === "number") {
    searchParams.set("limit", String(params.limit))
  }

  if (typeof params.offset === "number") {
    searchParams.set("offset", String(params.offset))
  }

  if (params.includeCount) {
    searchParams.set("includeCount", "true")
  }

  const response = await fetchWithAuthClient(`${CALENDAR_ENTRIES_URL}?${searchParams.toString()}`, {
    method: "GET",
    signal: options?.signal,
  })

  const payload = await response.json()
  if (!response.ok) {
    throw new Error(payload?.error || "Failed to fetch calendar entries")
  }

  const actions: ActionInfo[] = Array.isArray(payload?.data)
    ? (payload.data as ActionInfo[]).map(normalizeAction)
    : []

  return {
    actions,
    totalCount: typeof payload?.totalCount === "number" ? payload.totalCount : undefined,
    count: typeof payload?.count === "number" ? payload.count : actions.length,
  }
}

export async function updateCalendarEntry(
  entryId: string,
  payload: {
    postAt?: Date | null
    status?: string
    data?: unknown
  },
): Promise<ActionInfo> {
  const body: Record<string, unknown> = {}
  if (payload.postAt !== undefined) {
    body.postAt = payload.postAt ? payload.postAt.toISOString() : null
  }
  if (payload.status) {
    body.status = payload.status
  }
  if (payload.data !== undefined) {
    body.data = payload.data
  }

  const response = await fetchWithAuthClient(CALENDAR_ENTRY_URL(entryId), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result?.error || "Failed to update calendar entry")
  }

  return normalizeAction(result?.data || result)
}

export async function deleteCalendarEntry(entryId: string) {
  const response = await fetchWithAuthClient(CALENDAR_ENTRY_URL(entryId), {
    method: "DELETE",
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload?.error || "Failed to delete calendar entry")
  }
}

export async function clearCalendarEntries(payload: {
  agentId: string
  platform?: string
  startDate?: Date
  endDate?: Date
}) {
  const body: Record<string, unknown> = {
    agentId: payload.agentId,
  }

  if (payload.platform) {
    body.platform = payload.platform
  }
  if (payload.startDate) {
    body.startDate = payload.startDate.toISOString()
  }
  if (payload.endDate) {
    body.endDate = payload.endDate.toISOString()
  }

  const response = await fetchWithAuthClient(CALENDAR_CLEAR_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(result?.error || "Failed to clear calendar entries")
  }

  return result
}

export async function approveCalendarEntry(entryId: string) {
  const response = await fetchWithAuthClient(CALENDAR_ENTRY_APPROVE_URL(entryId), {
    method: "POST",
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || "Failed to approve calendar entry")
  }

  return normalizeAction(payload?.data || payload)
}

export async function rejectCalendarEntry(entryId: string, reason?: string) {
  const response = await fetchWithAuthClient(CALENDAR_ENTRY_REJECT_URL(entryId), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reason }),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || "Failed to reject calendar entry")
  }

  return normalizeAction(payload?.data || payload)
}

export async function scheduleCalendarEntry(entryId: string, postAt: Date) {
  const response = await fetchWithAuthClient(CALENDAR_ENTRY_SCHEDULE_URL(entryId), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ postAt: postAt.toISOString() }),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || "Failed to schedule calendar entry")
  }

  return normalizeAction(payload?.data || payload)
}

export async function autoScheduleCalendar(payload: {
  agentId: string
  durationWeeks: number
  mode?: string
  platform?: string
}) {
  const response = await fetchWithAuthClient(CALENDAR_AUTO_SCHEDULE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(result?.error || "Failed to auto schedule actions")
  }

  return result?.data || result
}

export async function generateCalendarEntry(entryId: string) {
  const response = await fetchWithAuthClient(CALENDAR_ENTRY_GENERATE_URL(entryId), {
    method: "POST",
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || "Failed to generate content for placeholder")
  }

  return payload
}

