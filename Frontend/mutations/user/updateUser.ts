"use server"

import { db, usersTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { personalUserInfoSchema } from "@/schemas/settings/settings-page-schemas"
import { eq } from "drizzle-orm"
import { z } from "zod"

export const updateUser = async (
  user: z.infer<typeof personalUserInfoSchema>
) => {
  const parsedUser = personalUserInfoSchema.safeParse(user)
  if (!parsedUser.success) {
    return { data: null, error: parsedUser.error.message }
  }
  const supabase = await createClient()

  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    return { data: null, error: "User not found" }
  }

  const [updatedUser] = await db
    .update(usersTable)
    .set({
      fullName: parsedUser.data.name,
      timezone: parsedUser.data.timezone,
    })
    .where(eq(usersTable.id, data.user.id))
    .returning({ email: usersTable.email })

  if (updatedUser.email !== parsedUser.data.email) {
    // start email change flow
    const { data: emailChangeData, error: emailChangeError } =
      await supabase.auth.updateUser({
        email: parsedUser.data.email,
      })

    if (emailChangeError) {
      return { data: null, error: emailChangeError.message }
    }
    return { data: "email_changed", error: null }
  } else {
    return { data: "", error: null }
  }
}
