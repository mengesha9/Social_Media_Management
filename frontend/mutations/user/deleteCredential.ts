"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { credentialsTable, db, eq } from "@squib/db"

export async function deleteCredential(credId: string) {
  try {
    const { data, error } = await getUserInfo({ withCredentials: true })
    if (error || !data) {
      console.error("Error deleting credential", error)
      return { error: "Failed to get user info" }
    }

    const foundCredential = data.credentials.find((cred) => cred.id === credId)
    if (!foundCredential) {
      console.error("Credential not found", credId)
      return { error: "Credential not found" }
    }

    await db.delete(credentialsTable).where(eq(credentialsTable.id, credId))
    return { error: null }
  } catch (error) {
    console.error("Error deleting credential", error)
    return { error: "Failed to delete credential" }
  }
}
