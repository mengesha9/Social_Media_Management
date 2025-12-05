"use server"

import { createClient } from "@/lib/supabase/server"
import { personalUserInfoSchema } from "@/schemas/settings/settings-page-schemas"
import { db, eq, usersTable } from "@squib/db"
import { z } from "zod"

export const updateUser = async (user: z.infer<typeof personalUserInfoSchema>) => {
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
    })
    .where(eq(usersTable.id, data.user.id))
    .returning({ email: usersTable.email })

  if (updatedUser.email !== parsedUser.data.email) {
    // Update database email immediately (Supabase will handle email confirmation)
    await db
      .update(usersTable)
      .set({
        email: parsedUser.data.email,
      })
      .where(eq(usersTable.id, data.user.id))

    // Trigger Supabase email change confirmation
    const { data: emailChangeData, error: emailChangeError } = await supabase.auth.updateUser(
      {
        email: parsedUser.data.email,
      },
      {
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/api/auth/callback?next=/dashboard/settings`,
      },
    )

    if (emailChangeError) {
      // Rollback database change if Supabase fails
      await db
        .update(usersTable)
        .set({
          email: updatedUser.email,
        })
        .where(eq(usersTable.id, data.user.id))
      return { data: null, error: emailChangeError.message }
    }
    return { data: "email_changed", error: null }
  } else {
    return { data: "", error: null }
  }
}
