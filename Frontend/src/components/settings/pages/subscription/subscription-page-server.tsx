import { getUserInvoiceInfo } from "@/lib/database/subscription/getUserInvoiceInfo"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import React from "react"
import SubscriptionPage from "./subscription-page"
import { getUsersRunningAgents } from "@/lib/database/agents/getUserRunningAgents"

export default async function SubscriptionPageServer({
  user,
}: {
  user: UserInfo
}) {
  const [invoice, runningAgents] = await Promise.all([
    getUserInvoiceInfo(),
    getUsersRunningAgents(user.id),
  ])
  if (invoice.error || !invoice.data) {
    return <div>Error: {invoice.error || "Unknown error"}</div>
  }
  if (runningAgents.error) {
    return <div>Error: {runningAgents.error}</div>
  }
  return (
    <SubscriptionPage
      initialRunningAgents={runningAgents.data}
      initialUserData={user}
      initialInvoice={invoice.data}
    />
  )
}
