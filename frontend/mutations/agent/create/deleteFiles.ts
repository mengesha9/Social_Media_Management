"use server"

import { eq } from "@squib/db"
import { db, imageUploadsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function deleteFiles(fileId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    const result = await db.delete(imageUploadsTable).where(eq(imageUploadsTable.id, fileId))
    return { data: result, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: error }
  }
}