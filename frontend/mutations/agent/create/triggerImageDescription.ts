"use server"

import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AGENT_GENERATE_IMAGE_SUMMARY_URL } from "@/constants/api"

export async function triggerImageDescription(uploadedImageIds: string[]) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    const response = await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: user.id,
        uploadedImages: uploadedImageIds,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Error triggering image description:", errorText)
      return { data: null, error: "Failed to trigger image description" }
    }
    return { data: true, error: null }
  } catch (error) {
    console.error("Error triggering image description:", error)
    return { data: null, error: "Failed to trigger image description" }
  }
}
