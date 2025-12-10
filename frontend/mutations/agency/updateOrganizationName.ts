"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { updateOrganizationNameSchema } from "@/schemas/accounts/organization-schemas"
import { agencyTable, db, eq } from "@squib/db"
import { z } from "zod"

export default async function updateOrganizationName(
  values: z.infer<typeof updateOrganizationNameSchema>,
) {
  try {
    const parsedValues = updateOrganizationNameSchema.safeParse(values)
    if (!parsedValues.success) {
      return { error: parsedValues.error.message }
    }
    const { data: user, error } = await getUserInfo({ withOrganization: true })
    if (error || !user) {
      return { error: "User not found" }
    }
    if (!user.agencyId) {
      return { error: "Organization not found" }
    }
    await db
      .update(agencyTable)
      .set({ name: parsedValues.data.name })
      .where(eq(agencyTable.id, user.agencyId))
    return { error: null }
  } catch (error) {
    return { error: "Failed to update organization name" }
  }
}
