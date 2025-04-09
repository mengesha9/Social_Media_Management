import SubscriptionSuccess from "@/features/settings/subscription/subscription-success"
import { notFound } from "next/navigation"
import React from "react"

export default async function page({
  searchParams,
}: {
  searchParams: Promise<{ plan: string }>
}) {
  const { plan } = await searchParams

  if (plan !== "basic" && plan !== "growth" && plan !== "free") {
    notFound()
  }

  return <SubscriptionSuccess plan={plan} />
}
