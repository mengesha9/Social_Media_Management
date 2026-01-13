import type { SmsResponseType } from "@squib/schemas"

export function parseSMSResponse(messageBody: string): {
  type: SmsResponseType
  rejectionReason?: string
} {
  const trimmed = messageBody.trim().toLowerCase()

  if (trimmed === "y" || trimmed === "yes") {
    return { type: "approve" }
  }

  if (trimmed === "r" || trimmed === "regenerate") {
    return { type: "regenerate" }
  }

  if (trimmed === "l" || trimmed === "link") {
    return { type: "link" }
  }

  if (trimmed.startsWith("n ")) {
    const reason = messageBody.trim().substring(2).trim()
    if (reason.length > 0) {
      return { type: "reject", rejectionReason: reason }
    }
    return { type: "reject" }
  }

  if (trimmed === "n" || trimmed === "no") {
    return { type: "reject" }
  }

  return { type: "unknown" }
}

export function isValidPhoneNumber(phone: string): boolean {
  const phoneRegex = /^\+[1-9]\d{1,14}$/
  return phoneRegex.test(phone)
}

export function normalizePhoneNumber(phone: string): string {
  let normalized = phone.trim()

  if (!normalized.startsWith("+")) {
    normalized = "+" + normalized
  }

  normalized = normalized.replace(/[^+\d]/g, "")

  return normalized
}
