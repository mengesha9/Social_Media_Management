"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { AGENT_GENERATE_IMAGE_SUMMARY_URL } from "@/constants/api"

export async function generateSummary(imageUploadId: string, fileName: string) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    const res = await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: user.id,
        imageUploadId: imageUploadId,
        imagePath: fileName,
      }),
    })
    if (!res.ok) {
      const errorText = await res.text()
      console.error(`Failed to tell go api to generate image summary: ${errorText}`)
      return { error: "Failed to generate image summary" }
    }

    return { data: "idk", error: null }
  } catch (error) {
    console.error("Error generating summary:", error)
    return { data: null, error: "Error generating summary" }
  }
}
