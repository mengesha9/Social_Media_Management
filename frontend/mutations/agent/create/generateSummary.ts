"use server"
import { createClient } from "@/lib/supabase/server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { AGENT_GENERATE_IMAGE_SUMMARY_URL } from "@/constants/api"
import { createAdminClient } from "@/lib/supabase/admin"

export async function generateSummary(imageUploadId: string, fileName: string) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    console.log('fileName', fileName)

    const res = await fetchWithAuthServer(AGENT_GENERATE_IMAGE_SUMMARY_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: user.id,
        imagePath: fileName,
      }),
    })
    if (!res.ok) {
      const errorText = await res.text()
      console.error(
        `Failed to tell go api to generate image summary: ${errorText}`
      )
      return { error: "Failed to generate image summary" }
    }

    // write to image_uploads table with ai_summary
    // const { data: imageUploadData, error: imageUploadError } = await supabase.from("image_uploads").update({
    //   ai_summary: (await res.json()).imageSummary,
    // }).eq("id", imageUploadId)

    // if (imageUploadError) {
    //   console.error("Error writing to image_uploads table:", imageUploadError)
    //   return { data: null, error: "Error writing to image_uploads table" }
    // }

    return { data: 'idk', error: null }
  } catch (error) {
    console.error("Error generating summary:", error)
    return { data: null, error: "Error generating summary" }
  }
}