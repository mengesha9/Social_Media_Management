"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { flowgladServer } from "@/lib/flowglad"
import { agencyBucketsTable, db, eq } from "@squib/db"
import { revalidatePath } from "next/cache"

export async function activateAgentBucket() {
  try {
    const [userInfoResult, billingResult] = await Promise.all([
      getUserInfo({ withOrganization: true }),
      flowgladServer.getBilling(),
    ])
    const { data: user, error } = userInfoResult
    const { currentSubscriptions } = billingResult
    if (error || !user) {
      return { data: null, error: "Unauthorized" }
    }
    if (!user.agencyId || !user.organization) {
      return { data: null, error: "Organization not found" }
    }
    const agencySubscriptions = currentSubscriptions?.filter((subscription) =>
      (subscription.metadata?.plan as string).includes("agency"),
    )
    if (agencySubscriptions?.length === 0) {
      return { data: null, error: "No agency subscription found" }
    }
    const existingBuckets = await db.query.agencyBucketsTable.findMany({
      where: eq(agencyBucketsTable.agencyId, user.agencyId),
    })
    if (existingBuckets.length >= (agencySubscriptions?.length ?? 0)) {
      return { data: null, error: "You have reached your bucket limit" }
    }
    const [newBucket] = await db
      .insert(agencyBucketsTable)
      .values({
        agencyId: user.agencyId,
        name: `Bucket ${existingBuckets.length + 1}`,
      })
      .returning({ id: agencyBucketsTable.id })
    if (!newBucket) {
      return { data: null, error: "Error activating bucket" }
    }
    revalidatePath("/dashboard/overview")
    return { data: newBucket?.id, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Error activating bucket" }
  }
}
