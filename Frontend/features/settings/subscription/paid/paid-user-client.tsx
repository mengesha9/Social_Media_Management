"use client"
import { PRICE_IDS } from "@/constants/stripe"
import { useToast } from "@/hooks/use-toast"
import { upgradeSubscription } from "@/mutations/stripe/stripe-client"
import {
  renewSubscription,
  suspendSubscription,
} from "@/mutations/stripe/stripe-server"
import { StripeData } from "@/types/stripe"
import { UserInfo } from "@/types/user"
import { format } from "date-fns"
import { useState } from "react"
import SubscriptionBilling from "../shared/subscription-billing"
import SubscriptionOverview from "../shared/subscription-overview"
import SubscriptionAgents from "./subscription-agents"

export default function PaidUserClient({
  initialUserData,
  initialStripeData,
}: {
  initialUserData: UserInfo
  initialStripeData: StripeData
}) {
  const [userData, setUserData] = useState<UserInfo>(initialUserData)
  const [stripeData, setStripeData] = useState<StripeData>(initialStripeData)
  const { toast } = useToast()
  // const router = useRouter()

  const handleRenewMonthly = async () => {
    const { error } = JSON.parse(await renewSubscription())
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    const oldUserObjectCopy = { ...userData }
    const oldCancelledSubscription = oldUserObjectCopy.subscriptions.find(
      (sub) =>
        sub.subscriptionStatus === "canceled" &&
        sub.priceId === PRICE_IDS.MONTHLY
    )
    if (!oldCancelledSubscription) {
      toast({
        title: "Failed to update UI",
      })
      return
    }

    setStripeData({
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
    setUserData(oldUserObjectCopy)
  }

  const handleCancelMonthly = async () => {
    const { error } = JSON.parse(await suspendSubscription())
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    toast({
      title: "Monthly subscription cancelled successfully",
    })
    const oldUserObjectCopy = { ...userData }
    oldUserObjectCopy.subscriptions = oldUserObjectCopy.subscriptions.map(
      (sub) => {
        if (
          sub.priceId === PRICE_IDS.ADDITIONAL_AGENT &&
          sub.subscriptionStatus === "active"
        ) {
          return {
            ...sub,
            subscriptionStatus: "canceled",
            canceledAt: new Date(),
          }
        }
        if (
          sub.priceId === PRICE_IDS.MONTHLY &&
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

    setUserData(oldUserObjectCopy)
    setStripeData({
      type: "monthly",
      items: [],
    })
  }

  // const handleCancelHourly = async () => {
  //   const { error } = JSON.parse(await cancelHourlySubscription())
  //   if (error) {
  //     toast({
  //       title: "Error",
  //       description: error,
  //     })
  //   }
  //   router.push("/dashboard/settings/subscription-success?plan=free")
  // }

  const upgradeNewAgent = async () => {
    const { error } = await upgradeSubscription(
      "ADDITIONAL_AGENT",
      userData.plan
    )
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
  }

  const handleCancelAgent = async (id: string) => {
    const { error } = JSON.parse(await suspendSubscription(id))
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    const oldUserObjectCopy = { ...userData }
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
    const oldInvoiceObjectCopy = { ...stripeData }
    oldInvoiceObjectCopy.items = oldInvoiceObjectCopy.items.filter(
      (item) => item.subscriptionId !== id
    )
    setStripeData(oldInvoiceObjectCopy)
    setUserData(oldUserObjectCopy)
    toast({
      title: "Agent canceled successfully",
      description: `You can still use the agent until ${format(
        new Date(oldSubscription.periodEnd),
        "MMMM do, yyyy"
      )}`,
    })
  }

  const handleRenewAgent = async (id: string) => {
    const { error } = JSON.parse(await renewSubscription(id))
    if (error) {
      toast({
        title: "Error",
        description: error,
      })
    }
    const oldUserObjectCopy = { ...userData }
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
    const oldInvoiceObjectCopy = { ...stripeData }
    oldInvoiceObjectCopy.items.push({
      subscriptionId: oldSubscription.subscriptionId,
      period_end: new Date(oldSubscription.periodEnd),
      description:
        oldSubscription.priceId === PRICE_IDS.ADDITIONAL_AGENT
          ? "Additional Agent"
          : "Growth Plan",
      amount:
        oldSubscription.priceId === PRICE_IDS.ADDITIONAL_AGENT ? 75000 : 200000,
      quantity: 1,
    })

    oldInvoiceObjectCopy.items.sort(
      (a: { period_end: Date }, b: { period_end: Date }) =>
        a.period_end.getTime() - b.period_end.getTime()
    )

    setUserData(oldUserObjectCopy)
    setStripeData(oldInvoiceObjectCopy)
    toast({
      title: "Agent renewed successfully",
    })
  }

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-6">
      <div className="col-span-3 flex h-fit flex-col gap-2 md:col-span-2 md:gap-6">
        <SubscriptionOverview
          user={userData}
          stripeData={stripeData}
          handleRenewMonthly={handleRenewMonthly}
          // handleCancel={
          //   userData.plan === "hourly"
          //     ? handleCancelHourly
          //     : handleCancelMonthly
          // }
          handleCancel={handleCancelMonthly}
        />

        {/* {userData.plan === "hourly" && <HourlyUserUpgrade user={userData} />} */}
        {userData.plan === "monthly" && (
          <SubscriptionAgents
            user={userData}
            onNewAgent={upgradeNewAgent}
            onCancelAgent={handleCancelAgent}
            onRenewAgent={handleRenewAgent}
          />
        )}
      </div>
      <div className="col-span-3 h-fit md:col-span-1">
        <SubscriptionBilling user={userData} stripeData={stripeData} />
      </div>
    </div>
  )
}
