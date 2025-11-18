"use server"

export async function trackToneSelection(actionId: string, toneLabel: string) {
  try {
    const response = await fetch(`/api/tone/analytics/track-selection`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actionId,
        toneLabel,
      }),
    })

    if (!response.ok) {
      // Silent fail - analytics shouldn't block UX
      return { data: null, error: null }
    }

    return { data: true, error: null }
  } catch (error) {
    // Silent fail - analytics shouldn't block UX
    return { data: null, error: null }
  }
}


