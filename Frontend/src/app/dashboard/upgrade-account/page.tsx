import React from "react"
import PageLayout from "@/components/layout/page-layout"
import { redirect } from "next/navigation"
import Buttons from "./buttons"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { db } from "@/db"
import { eq } from "drizzle-orm"
import { subscriptionsTable } from "@/db/schema/stripe/subscriptions-schema"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ redirect: string; success: string }>
}) {
  const params = await searchParams
  const user = await getUserInfo()
  const subscriptions = await db.query.subscriptionsTable.findMany({
    where: eq(subscriptionsTable.userId, user!.id),
  })

  if (!user) {
    redirect("/login")
  }

  return (
    <PageLayout>
      <div className="flex flex-col gap-4 px-4">
        {params.success === "true" && (
          <p className="text-green-500">Successfully completed action</p>
        )}
        {params.success === "false" && (
          <p className="text-red-500">Failed to complete action</p>
        )}
        <p>Your current plan is {user.plan}</p>
        <Buttons
          plan={user.plan}
          subscriptionId={user.subscription?.subscriptionId}
          hoursUsed={user.subscription?.hoursUsed}
          email={user.email}
          agentLimit={user.agentLimit}
          activeAgents={0}
          subscriptions={subscriptions}
        />
      </div>
    </PageLayout>
  )
}
