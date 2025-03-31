import { getUserInvoiceInfo } from "@/lib/database/subscription/getUserInvoiceInfo"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import React from "react"
import SubscriptionPage from "./subscription-page"

export default async function SubscriptionPageServer({
  user,
}: {
  user: UserInfo
}) {
  const invoice = await getUserInvoiceInfo()
  if (invoice.error || !invoice.data) {
    return <div>Error: {invoice.error || "Unknown error"}</div>
  }
  return (
    <SubscriptionPage initialUserData={user} initialInvoice={invoice.data} />
  )
}
