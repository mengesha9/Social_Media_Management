"use client"

import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { useToast } from "@/hooks/use-toast"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import SectionOverview from "./sections/section-overview.tsx"
import SectionSubscription from "./sections/section-subscription.tsx"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import {
  cancelHourlySubscription,
  createSubscriptionCheckout,
  renewSubscription,
  suspendSubscription,
  upgradeFromHourlyToMonthly,
} from "@/features/stripe/stripe"
import { loadStripe } from "@stripe/stripe-js"
import SectionAgents from "./sections/section-agents/index"
import SectionBilling from "./sections/section-billing/index"
import { differenceInMinutes, format } from "date-fns"
import { Invoice } from "@/lib/database/subscription/types/index"

const stripePk = process.env.NEXT_PUBLIC_STRIPE_PK!
const ADDITIONAL_AGENT_PRICE_ID =
  process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!
const MONTHLY_PRICE_ID = process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!
const HOURLY_PRICE_ID = process.env.NEXT_PUBLIC_HOURLY_PRICE_ID!

if (!ADDITIONAL_AGENT_PRICE_ID) {
  throw new Error("ADDITIONAL_AGENT_PRICE_ID is not set")
}
if (!MONTHLY_PRICE_ID) {
  throw new Error("MONTHLY_PRICE_ID is not set")
}
if (!HOURLY_PRICE_ID) {
  throw new Error("HOURLY_PRICE_ID is not set")
}
if (!stripePk) {
  throw new Error("STRIPE_PK is not set")
}

export default function SubscriptionPage({
  initialUserData,
  initialInvoice,
  initialRunningAgents,
}: {
  initialUserData: UserInfo
  initialInvoice: Invoice
  initialRunningAgents: string[] // array of running agent ids
}) {
  const { toast } = useToast()
  const [user, setUser] = useState<UserInfo>(initialUserData)
  const [invoice, setInvoice] = useState<Invoice>(initialInvoice)
  const [runningAgents, setRunningAgents] =
    useState<string[]>(initialRunningAgents)
  const searchParams = useSearchParams()
  const success = searchParams.get("success")

  useEffect(() => {
    if (success) {
      if (success === "false") {
        toast({
          title: "Payment Failed",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      let successMessage = ""
      switch (success) {
        case "monthly":
          successMessage = "Welcome to the Growth Plan!"
          break
        case "hourly":
          successMessage = "Welcome to the Basic Plan!"
          break
        case "additional_agent":
          successMessage = "Additional agent added successfully!"
          break
      }
      toast({
        title: "Payment Successful",
        description: successMessage,
      })
    }
  }, [success])

  const upgradeSubscription = async (
    plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT"
  ) => {
    try {
      let session
      if (user.plan === "hourly" && plan === "MONTHLY") {
        session = JSON.parse(await upgradeFromHourlyToMonthly())
      } else {
        session = JSON.parse(await createSubscriptionCheckout(plan))
      }

      if (!stripePk) {
        toast({
          title: "Stripe Public Key not found",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      const stripe = await loadStripe(stripePk)
      if (!stripe) {
        toast({
          title: "Failed to load Stripe",
          description: "Please try again later",
          variant: "destructive",
        })
        return
      }
      const res = await stripe.redirectToCheckout({
        sessionId: session.id,
      })
      if (res?.error) {
        toast({
          title: "An unknown error occurred",
          description: res.error.message || "Please try again later",
          variant: "destructive",
        })
        return
      }
    } catch (error) {
      console.error(error)
      toast({
        title: "Unable to upgrade subscription",
        description: error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }

  const handleCancelAgent = async (id: string) => {
    const res = JSON.parse(await suspendSubscription(id))
    if (res.error) {
      console.error(res.error)
      toast({
        title: "Failed to cancel agent",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
      return
    }
    const oldUserObjectCopy = { ...user }
    const oldSubscription = oldUserObjectCopy.subscriptions.find(
      (sub) => sub.subscriptionId === id
    )
    if (!oldSubscription) {
      toast({
        title: "Failed to update UI",
        description: "Please refresh the page",
        variant: "destructive",
      })
      return
    }
    oldSubscription!.subscriptionStatus = "canceled"
    oldSubscription!.canceledAt = new Date()
    const oldInvoiceObjectCopy = { ...invoice }
    oldInvoiceObjectCopy.items = oldInvoiceObjectCopy.items.filter(
      (item) => item.subscriptionId !== id
    )
    setInvoice(oldInvoiceObjectCopy)
    setUser(oldUserObjectCopy)
    toast({
      title: "Agent canceled successfully",
      description: `You can still use the agent until ${format(
        new Date(oldSubscription.periodEnd),
        "MMMM do, yyyy"
      )}`,
    })
  }

  const handleRenewAgent = async (id: string) => {
    const res = JSON.parse(await renewSubscription(id))
    if (res.error) {
      console.error(res.error)
      toast({
        title: "Failed to renew agent",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
      return
    }
    const oldUserObjectCopy = { ...user }
    const oldSubscription = oldUserObjectCopy.subscriptions.find(
      (sub) => sub.subscriptionId === id
    )
    if (!oldSubscription) {
      toast({
        title: "Failed to update UI",
        description: "Please refresh the page",
        variant: "destructive",
      })
      return
    }
    oldSubscription!.subscriptionStatus = "active"
    oldSubscription!.canceledAt = null
    const oldInvoiceObjectCopy = { ...invoice }
    oldInvoiceObjectCopy.items.push({
      subscriptionId: oldSubscription.subscriptionId,
      period_end: new Date(oldSubscription.periodEnd),
      description:
        oldSubscription.priceId === ADDITIONAL_AGENT_PRICE_ID
          ? "Additional Agent"
          : "Growth Plan",
      amount:
        oldSubscription.priceId === ADDITIONAL_AGENT_PRICE_ID ? 75000 : 200000,
      quantity: 1,
    })

    oldInvoiceObjectCopy.items.sort(
      (a: { period_end: Date }, b: { period_end: Date }) =>
        a.period_end.getTime() - b.period_end.getTime()
    )

    setUser(oldUserObjectCopy)
    setInvoice(oldInvoiceObjectCopy)
    toast({
      title: "Agent renewed successfully",
    })
  }

  const handleRenewMonthly = async () => {
    const res = JSON.parse(await renewSubscription())
    if (res.error) {
      console.error(res.error)
      toast({
        title: "Failed to renew monthly",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
      return
    }
    toast({
      title: "Monthly subscription renewed successfully",
    })
    const oldUserObjectCopy = { ...user }
    const oldCancelledSubscription = oldUserObjectCopy.subscriptions.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === MONTHLY_PRICE_ID
    )
    if (!oldCancelledSubscription) {
      toast({
        title: "Failed to update UI",
      })
      return
    }

    setInvoice({
      type: "monthly",
      items: [
        {
          subscriptionId: oldCancelledSubscription.subscriptionId,
          period_end: new Date(oldCancelledSubscription.periodEnd),
          description: "Monthly subscription",
          amount: 200000,
          quantity: 1,
        },
      ],
    })
    oldCancelledSubscription.subscriptionStatus = "active"
    oldCancelledSubscription.canceledAt = null
    setUser(oldUserObjectCopy)
  }

  const handleCancelMonthly = async () => {
    const res = JSON.parse(await suspendSubscription())
    if (res.error) {
      console.error(res.error)
      toast({
        title: "Failed to cancel monthly",
        description: res.error.message || "Please try again later",
        variant: "destructive",
      })
      return
    }
    toast({
      title: "Monthly subscription cancelled successfully",
    })
    let oldUserObjectCopy = { ...user }
    oldUserObjectCopy.subscriptions = oldUserObjectCopy.subscriptions.map(
      (sub) => {
        if (
          sub.priceId === ADDITIONAL_AGENT_PRICE_ID &&
          sub.subscriptionStatus === "active"
        ) {
          return {
            ...sub,
            subscriptionStatus: "canceled",
            canceledAt: new Date(),
          }
        }
        if (
          sub.priceId === MONTHLY_PRICE_ID &&
          sub.subscriptionStatus === "active"
        ) {
          return {
            ...sub,
            subscriptionStatus: "canceled",
            canceledAt: new Date(),
          }
        }
        return sub
      }
    )

    setUser(oldUserObjectCopy)
    setInvoice({
      type: "monthly",
      items: [],
    })
  }

  const handleCancelHourly = async () => {
    try {
      const res = JSON.parse(await cancelHourlySubscription())
      if (res.error) {
        console.error(res.error)
        toast({
          title: "Failed to cancel hourly",
          description: res.error.message || "Please try again later",
          variant: "destructive",
        })
        return
      }
      toast({
        title: "Hourly subscription cancelled successfully",
      })
      const oldUserObjectCopy = { ...user }
      oldUserObjectCopy.plan = "free"
      setUser(oldUserObjectCopy)
      setInvoice({
        type: "free",
        items: [],
      })
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to cancel hourly",
        description: error.message || "Please try again later",
        variant: "destructive",
      })
    }
  }

  const now = new Date()
  const sunday = new Date(now)
  sunday.setDate(now.getDate() - now.getDay()) // Get last Sunday
  sunday.setHours(0, 0, 0, 0)
  const nextSunday = new Date(sunday)
  nextSunday.setDate(sunday.getDate() + 7)

  let weeklyUsageMinutes = user.agentRuntimeSessions
    .filter((session) => {
      return (
        session.endTime.getTime() >= sunday.getTime() &&
        session.endTime.getTime() < nextSunday.getTime()
      )
    })
    .reduce((acc, session) => acc + session.loggedMinutes, 0)

  // if there is a current ongoing session, add that to the weekly usage
  if (user.ongoingAgentRuntimeSessions.length > 0) {
    const ongoingUsageMinutes = user.ongoingAgentRuntimeSessions.reduce(
      (acc, session) =>
        acc + differenceInMinutes(new Date(), session.startTime),
      0
    )
    weeklyUsageMinutes += ongoingUsageMinutes
  }

  return (
    <SectionLayout flexDirection="column" gap="md" paddingBottom="lg">
      <StandardHeader
        title="Subscription"
        subtitle="Manage your subscription plan, billing details, and agent allocation"
        size="sm"
        className="justify-between border-b border-gray-200 pb-6"
      />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="col-span-2 flex flex-col gap-6">
          {user.plan !== "free" && (
            <SectionOverview
              user={user}
              invoice={invoice}
              runningAgents={runningAgents}
              handleRenewMonthly={handleRenewMonthly}
              onCancel={
                user.plan === "hourly"
                  ? handleCancelHourly
                  : handleCancelMonthly
              }
            />
          )}
          <SectionSubscription
            user={user}
            runningAgents={runningAgents}
            upgradeToHourly={() => upgradeSubscription("HOURLY")}
            upgradeToMonthly={() => upgradeSubscription("MONTHLY")}
          />
          {user.plan === "monthly" && (
            <SectionAgents
              onAddExtraAgent={() => upgradeSubscription("ADDITIONAL_AGENT")}
              user={user}
              handleCancelAgent={handleCancelAgent}
              handleRenewAgent={handleRenewAgent}
            />
          )}
        </div>
        <div className="col-span-1">
          {user.plan !== "free" && (
            <SectionBilling
              invoice={invoice}
              lastSunday={sunday}
              nextSunday={nextSunday}
              weeklyUsageMinutes={weeklyUsageMinutes}
            />
          )}
        </div>
      </div>
    </SectionLayout>
  )
}
