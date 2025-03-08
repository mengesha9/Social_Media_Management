import { db } from "@/db"
import { createClient } from "@/lib/utils/supabase/server"
import { agentsTable } from "@/db/schema"
import { eq } from "drizzle-orm"

export const getFullUserAgentData = async (agentId: string) => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error) {
    return null
  }
  try {
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        auth: true,
        backgroundData: true,
        character: true,
        agentBehaviorLimits: true,
      },
    })
    return agent || null
  } catch (error) {
    console.error(error)
    return null
  }
}
