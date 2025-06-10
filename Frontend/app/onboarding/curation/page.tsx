import CurationClient from "@/features/agent-onboarding/curation/curation-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getUserCharacter } from "@/fetches/user/getUserCharacter"

export default async function page() {
  const [{ data: user, error }, { data: character, error: characterError }] =
    await Promise.all([getUserInfo(), getUserCharacter()])

  if (error || !user || !character || characterError) {
    console.error(error)
    return <div>Error</div>
  }

  return <CurationClient user={user} character={character} />
}
