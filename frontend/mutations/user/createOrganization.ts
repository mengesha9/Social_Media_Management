"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { createOrganizationSchema } from "@/schemas/accounts/organization-schemas"
import {
  agencyTable,
  agencyUserRolesTable,
  and,
  credentialsTable,
  db,
  eq,
  isNull,
  usersTable,
} from "@squib/db"
import { z } from "zod"

export async function createOrganization(values: z.infer<typeof createOrganizationSchema>) {
  const { data: user, error } = await getUserInfo()
  if (error || !user) {
    return { error: "User not found" }
  }
  if (!user.supabaseMetadata.is_agency) {
    return { error: "You are not an agency" }
  }
  if (user.agencyId) {
    return { error: "You are already a member of an organization" }
  }
  let joinCode = Math.floor(100000 + Math.random() * 900000).toString()
  while (true) {
    const existingJoinCode = await db.query.agencyTable.findFirst({
      where: eq(agencyTable.joinCode, joinCode),
    })
    if (existingJoinCode) {
      joinCode = Math.floor(100000 + Math.random() * 900000).toString()
    } else {
      break
    }
  }

  const [newOrganization] = await db
    .insert(agencyTable)
    .values({
      name: values.name,
      joinCode: joinCode,
    })
    .returning({ id: agencyTable.id })
  await db.insert(agencyUserRolesTable).values({
    userId: user.id,
    agencyId: newOrganization.id,
    role: "owner",
  })
  if (!newOrganization) {
    return { error: "Failed to create organization" }
  }
  const supabase = await createClient()
  const { error: updateUserError } = await supabase.auth.updateUser({
    data: {
      agency_id: newOrganization.id,
    },
  })
  if (updateUserError) {
    return { error: "Failed to update user" }
  }
  await db
    .update(usersTable)
    .set({
      agencyId: newOrganization.id,
    })
    .where(eq(usersTable.id, user.id))

  // Migrate user-level credentials to agency-level
  // This allows users to access their existing platform accounts after upgrading to agency
  await db
    .update(credentialsTable)
    .set({
      agencyId: newOrganization.id,
      userId: null,
    })
    .where(and(eq(credentialsTable.userId, user.id), isNull(credentialsTable.agencyId)))
}
