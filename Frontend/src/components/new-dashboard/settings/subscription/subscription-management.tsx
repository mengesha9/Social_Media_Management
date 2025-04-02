"use client"

import { useToast } from "@/hooks"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import {
  handleCancelHourly,
  handleCancelMonthly,
  handleCancelSubscription,
  handleRenewMonthly,
  handleRenewSubscription,
  upgradeSubscription,
} from "@/new-src/actions/client/subscription"
import { Invoice } from "@/new-src/actions/types/subscription"
import { useState } from "react"
import { SegmentAgents } from "./segments/segment-agents"
import { SegmentBilling } from "./segments/segment-billing"
import SegmentOverview from "./segments/segment-overview"
import SegmentSubscription from "./segments/segment-subscription"

export type planName = "free" | "hourly" | "monthly"

export type Plan = {
  name: planName
  label: string
  message: string
  initialPrice?: number
  maxAgents?: number
  weeklyHours?: number
}

const plans: Record<planName, Plan> = {
  free: {
    name: "free",
    label: "Free",
    message:
      "Free to try out our platform. Upgrade to start your agent journey.",
  },
  hourly: {
    name: "hourly",
    label: "Basic",
    message:
      "For small teams and startups. Provides 1 agent for 40 hours per week.",
    initialPrice: 50,
    maxAgents: 1,
    weeklyHours: 40,
  },
  monthly: {
    name: "monthly",
    label: "Growth",
    message:
      "The Growth Plan is our most popular plan, designed for teams that need more agents.",
    initialPrice: 2000,
    maxAgents: 5,
    weeklyHours: 40,
  },
}

export default function SubscriptionManagement({
  initialUser,
  initialBillingInfo,
  initialRunningAgents,
}: {
  initialUser: UserInfo
  initialBillingInfo: Invoice
  initialRunningAgents: string[]
}) {
  const [user, setUser] = useState<UserInfo>(initialUser)
  const [billingInfo, setBillingInfo] = useState<Invoice>(initialBillingInfo)
  const [runningAgents] =
    useState<string[]>(initialRunningAgents)

  const { toast } = useToast()
  const plan = plans[billingInfo.type as planName]

  console.log("Billing Info: ", billingInfo)

  const totalAmount =
    billingInfo.items.reduce((acc, item) => acc + item.amount, 0) / 100

  const onUpdate = async (plan: "HOURLY" | "MONTHLY" | "ADDITIONAL_AGENT") => {
    const res = await upgradeSubscription(user, plan)
    if (plan === "ADDITIONAL_AGENT") {
      if (res.success) {
        toast({
          title: "Agent Purchased",
          description: "Your additional agent has been purchased",
        })
      } else if (res.error) {
        toast({
          title: "Error Purchasing Agent",
          description: res.error || "Please try again later",
          variant: "destructive",
        })
      }
    } else if (plan === "HOURLY") {
      if (res.success) {
        toast({
          title: "Subscription Upgraded",
          description: "Your subscription has been upgraded to hourly",
        })
      } else if (res.error) {
        toast({
          title: "Error Upgrading Subscription",
          description: res.error || "Please try again later",
          variant: "destructive",
        })
      }
    } else if (plan === "MONTHLY") {
      if (res.success) {
        toast({
          title: "Subscription Upgraded",
          description: "Your subscription has been upgraded to monthly",
        })
      } else if (res.error) {
        toast({
          title: "Error Upgrading Subscription",
          description: res.error || "Please try again later",
          variant: "destructive",
        })
      }
    }
  }

  const onResubscribe = async () => {
    const response = await handleRenewMonthly(user)
    if (response.success) {
      toast({
        title: "Subscription Renewed",
        description: "Your subscription has been renewed",
      })

      if (response.user) {
        setUser(response.user)
      }
      if (response.invoice) {
        setBillingInfo(response.invoice)
      }
    } else if (response.error) {
      toast({
        title: "Error Renewing Subscription",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
      return
    }
  }

  const onCancel = async () => {
    if (user.plan === "hourly") {
      const response = await handleCancelHourly(user, billingInfo)
      if (response.success) {
        toast({
          title: "Subscription Cancelled",
          description: "Your hourly subscription has been cancelled",
        })
        if (response.user) {
          setUser(response.user)
        }
        if (response.invoice) {
          setBillingInfo(response.invoice)
        }
      } else if (response.error) {
        toast({
          title: "Error Cancelling Subscription",
          description: response.error || "Please try again later",
          variant: "destructive",
        })
      }
    } else if (user.plan === "monthly") {
      const response = await handleCancelMonthly(user)
      if (response.success) {
        toast({
          title: "Subscription Cancelled",
          description: "Your monthly subscription has been cancelled",
        })
        if (response.user) {
          setUser(response.user)
        }
        if (response.invoice) {
          setBillingInfo(response.invoice)
        }
      } else if (response.error) {
        toast({
          title: "Error Cancelling Subscription",
          description: response.error || "Please try again later",
          variant: "destructive",
        })
      }
    }
  }

  const onCancelAgent = async (subscriptionId: string) => {
    const response = await handleCancelSubscription(
      user,
      billingInfo,
      subscriptionId
    )
    if (response.success) {
      toast({
        title: "Agent Cancelled",
        description: "Your agent has been cancelled",
      })

      if (response.user) {
        setUser(response.user)
      }
      if (response.invoice) {
        setBillingInfo(response.invoice)
      }
    } else if (response.error) {
      toast({
        title: "Error Cancelling Agent",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
    }
  }

  const onRenewAgent = async (subscriptionId: string) => {
    const response = await handleRenewSubscription(
      user,
      billingInfo,
      subscriptionId
    )
    if (response.success) {
      toast({
        title: "Agent Renewed",
        description: "Your agent has been renewed",
      })

      if (response.user) {
        setUser(response.user)
      }
      if (response.invoice) {
        setBillingInfo(response.invoice)
      }
    } else if (response.error) {
      toast({
        title: "Error Renewing Agent",
        description: response.error || "Please try again later",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex flex-row gap-4">
      <div className="flex flex-col gap-4 flex-1">
        {plan.name !== "free" && (
          <SegmentOverview
            user={user}
            planLabel={plan.label}
            totalAmount={totalAmount}
            runningAgents={runningAgents.length}
            onCancel={onCancel}
            onResubscribe={onResubscribe}
          />
        )}
        <SegmentSubscription
          user={user}
          planName={plan.name}
          planLabel={plan.label}
          message={plan.message}
          weeklyHours={plan.weeklyHours}
          onUpdate={onUpdate}
        />
        {plan.name === "monthly" && (
          <SegmentAgents
            user={user}
            onPurchaseAgent={() => onUpdate("ADDITIONAL_AGENT")}
            onCancelAgent={onCancelAgent}
            onRenewAgent={onRenewAgent}
          />
        )}
      </div>
      <div className="flex flex-col gap-4 w-[400px]">
        {plan.name !== "free" && (
          <SegmentBilling totalAmount={totalAmount} billingInfo={billingInfo} />
        )}
      </div>
    </div>
  )
}
