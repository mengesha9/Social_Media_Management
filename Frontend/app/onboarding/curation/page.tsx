import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { charactersTable, db, eq } from "@squib/db"
import { notFound } from "next/navigation"

const checkIfCharacterExists = async (userId: string) => {
  const character = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, userId),
  })
  if (!character) {
    return false
  }
  return true
}

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>User error: {error}</div>
  }
  if (user.metadata.pending_access !== 2) {
    return notFound()
  }
  const characterExists = await checkIfCharacterExists(user.id)
  if (!characterExists) {
    return <div>Character has not been created</div>
  }

  return <CurationClient />
}
