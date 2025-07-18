import { getPrivateEnv } from "./getPrivateEnv"

export async function sendWelcomeEmail(userId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const expressApiUrl = getPrivateEnv("EXPRESS_API_URL")
    const expressSecret = getPrivateEnv("EXPRESS_SECRET")

    if (!expressApiUrl || !expressSecret) {
      console.error("[sendWelcomeEmail] Missing environment variables")
      return { success: false, error: "Configuration error" }
    }

    const response = await fetch(`${expressApiUrl}/welcome/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
      },
      body: JSON.stringify({ userId }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("[sendWelcomeEmail] API error:", errorData)
      return { success: false, error: errorData.error || "Failed to send welcome email" }
    }

    const data = await response.json()
    return { success: true }
  } catch (error) {
    console.error("[sendWelcomeEmail] Error:", error)
    return { success: false, error: "Failed to send welcome email" }
  }
}