import type { Action, UserMediaReference } from "@squib/db"

export function getActionTitleFromData(action: Action | null | undefined): string {
  if (!action) {
    return "Content"
  }

  const client = action.client ?? "content"
  const capitalizedClient = `${client.charAt(0).toUpperCase()}${client.slice(1)}`
  const actionType = (action as { type?: string }).type

  if (actionType) {
    return `${capitalizedClient} ${actionType}`
  }

  return `${capitalizedClient} content`
}

export function getPrimaryActionText(action: Action | null | undefined): string {
  if (!action) {
    return "Content unavailable"
  }

  const data = action as Record<string, unknown>

  if (action.client === "twitter") {
    if ("content" in data) {
      const content = data.content as unknown
      if (typeof content === "string") {
        return content
      }
      if (
        content &&
        typeof content === "object" &&
        "text" in content &&
        typeof (content as any).text === "string"
      ) {
        return (content as any).text as string
      }
    }
    if ("variations" in data && Array.isArray(data.variations) && data.variations.length > 0) {
      const first = data.variations[0]
      if (
        first &&
        typeof first === "object" &&
        "content" in first &&
        typeof (first as any).content === "string"
      ) {
        return (first as any).content as string
      }
    }
  }

  if (action.client === "linkedin") {
    if ("content" in data) {
      const content = data.content as unknown
      if (typeof content === "string") {
        return content
      }
      if (
        content &&
        typeof content === "object" &&
        "text" in content &&
        typeof (content as any).text === "string"
      ) {
        return (content as any).text as string
      }
    }
    if ("variations" in data && Array.isArray(data.variations) && data.variations.length > 0) {
      const first = data.variations[0]
      if (
        first &&
        typeof first === "object" &&
        "content" in first &&
        typeof (first as any).content === "string"
      ) {
        return (first as any).content as string
      }
    }
  }

  if (action.client === "reddit") {
    if ("content" in data && typeof (data as any).content === "string") {
      return (data as any).content as string
    }
    if ("title" in data && typeof (data as any).title === "string") {
      const title = (data as any).title as string
      const text = typeof (data as any).text === "string" ? `\n\n${(data as any).text}` : ""
      return `${title}${text}`
    }
  }

  if ("content" in data && typeof (data as any).content === "string") {
    return (data as any).content as string
  }

  return "Content unavailable"
}

export function getActionMediaReferences(action: Action | null | undefined): UserMediaReference[] {
  if (!action) {
    return []
  }

  const media: UserMediaReference[] = []
  const data = action as Record<string, unknown>

  const addMedia = (items?: unknown) => {
    if (Array.isArray(items)) {
      for (const item of items) {
        if (
          item &&
          typeof item === "object" &&
          "id" in item &&
          "url" in item &&
          typeof (item as any).id === "string" &&
          typeof (item as any).url === "string"
        ) {
          media.push(item as UserMediaReference)
        }
      }
    }
  }

  if ("imageData" in data) {
    addMedia(data.imageData)
  }

  if ("videoData" in data) {
    addMedia(data.videoData)
  }

  return media
}
