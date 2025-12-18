"use client"

import { trpc } from "@/lib/trpc/client"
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
  const result = await trpc.calendar.getEntries.query(
    {
      agentId: params.agentId,
      startDate: params.startDate?.toISOString(),
      endDate: params.endDate?.toISOString(),
      platform: params.platform as "twitter" | "linkedin" | "reddit" | undefined,
      type: params.types?.join(","),
      status: params.statuses?.join(","),
      limit: params.limit,
      offset: params.offset,
      includeCount: params.includeCount,
    },
    {
      signal: options?.signal,
    },
  )

  const actions: ActionInfo[] = Array.isArray(result?.data)
    ? (result.data as unknown as ActionInfo[]).map(normalizeAction)
    : []

  return {
    actions,
    totalCount: typeof result?.totalCount === "number" ? result.totalCount : undefined,
    count: typeof result?.count === "number" ? result.count : actions.length,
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
  const result = await trpc.calendar.updateEntry.mutate({
    id: entryId,
    postAt:
      payload.postAt !== undefined
        ? payload.postAt
          ? payload.postAt.toISOString()
          : null
        : undefined,
    status: payload.status as any,
    data: payload.data,
  })

  return normalizeAction((result?.data || result) as unknown as ActionInfo)
}

export async function deleteCalendarEntry(entryId: string) {
  await trpc.calendar.deleteEntry.mutate({ id: entryId })
}

export async function clearCalendarEntries(payload: {
  agentId: string
  platform?: string
  startDate?: Date
  endDate?: Date
}) {
  return await trpc.calendar.clear.mutate({
    agentId: payload.agentId,
    platform: payload.platform as "twitter" | "linkedin" | "reddit" | undefined,
    startDate: payload.startDate?.toISOString(),
    endDate: payload.endDate?.toISOString(),
  })
}

export async function approveCalendarEntry(entryId: string) {
  const result = await trpc.calendar.approveEntry.mutate({ id: entryId })
  return normalizeAction((result?.data || result) as unknown as ActionInfo)
}

export async function rejectCalendarEntry(entryId: string, reason?: string) {
  const result = await trpc.calendar.rejectEntry.mutate({ id: entryId, reason })
  return normalizeAction((result?.data || result) as unknown as ActionInfo)
}

export async function scheduleCalendarEntry(entryId: string, postAt: Date) {
  const result = await trpc.calendar.scheduleEntry.mutate({
    id: entryId,
    postAt: postAt.toISOString(),
  })
  return normalizeAction((result?.data || result) as unknown as ActionInfo)
}

export async function autoScheduleCalendar(payload: {
  agentId: string
  durationWeeks: number
  mode?: string
  platform?: string
}) {
  return await trpc.actions.autoSchedule.mutate({
    agentId: payload.agentId,
    durationWeeks: payload.durationWeeks,
    mode: payload.mode as "authentic" | "engagement_max" | undefined,
    platform: payload.platform as "twitter" | "linkedin" | "reddit" | undefined,
  })
}

export async function generateCalendarEntry(entryId: string) {
  return await trpc.calendar.generateEntry.mutate({ id: entryId })
}

export async function getActionInfo(actionId: string): Promise<ActionInfo> {
  const result = await trpc.actions.getInfo.query({ id: actionId })
  return normalizeAction(result as unknown as ActionInfo)
}
