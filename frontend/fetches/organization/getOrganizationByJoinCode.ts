import { unscrambleJoinCode } from "@/utils/joinCodes"
import { agencyTable, db, eq } from "@squib/db"

export default async function getOrganizationByJoinCode(joinCode: string) {
  try {
    const unscrambledCode = unscrambleJoinCode(joinCode)
    const organization = await db.query.agencyTable.findFirst({
      where: eq(agencyTable.joinCode, unscrambledCode),
    })
    if (!organization) {
      return { data: null, error: "Organization not found" }
    }
    return { data: organization, error: null }
  } catch (error) {
    return { data: null, error: "Failed to get organization" }
  }
}
