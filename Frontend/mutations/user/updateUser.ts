"use server"

import { db } from "@/db"
import { usersTable } from "@/db/schema"
import { createClient } from "@/lib/supabase/server"
import { personalUserInfoSchema } from "@/schemas/settings/settings-page-schemas"
import { eq } from "drizzle-orm"
import { z } from "zod"

export const updateUser = async (
  user: z.infer<typeof personalUserInfoSchema>
) => {
  const parsedUser = personalUserInfoSchema.parse(user)
  const supabase = await createClient()

  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "User not found" }
  }

  const [updatedUser] = await db
    .update(usersTable)
    .set({
      fullName: parsedUser.name,
    })
    .where(eq(usersTable.id, data.user.id))
    .returning({ email: usersTable.email })

  if (updatedUser.email !== parsedUser.email) {
    // start email change flow
    const { data: emailChangeData, error: emailChangeError } =
      await supabase.auth.updateUser({
        email: parsedUser.email,
      })

    if (emailChangeError) {
      return { data: null, error: emailChangeError.message }
    }
    console.log("emailChangeData", emailChangeData)
    return { data: "email_changed", error: null }
  } else {
    return { data: "", error: null }
  }
}
