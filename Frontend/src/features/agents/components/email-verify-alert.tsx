import EmailAlert from "@/components/interface/alert/email-alert"
import SectionLayout from "@/components/layout/section-layout"
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { eq } from "drizzle-orm"

export default async function EmailVerifyAlert() {
  const supabase = await createClient()
  const user = await supabase.auth.getUser()

  if (!user.data.user) {
    return null
  }

  let response
  try {
    response = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, user.data.user.id),
    })
  } catch (error) {
    console.error("Error fetching user:", error)
    return null
  }

  if (!response?.emailVerified) {
    return (
      <SectionLayout>
        <EmailAlert />
      </SectionLayout>
    )
  }

  return null
}
