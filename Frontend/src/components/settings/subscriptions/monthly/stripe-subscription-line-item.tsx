"use client"

import { StripeSubscription } from "@/lib/database/user/getStripeSubscriptions"
import {
  CancelAdditionalAgentButton,
  CancelSubscriptionButton,
} from "../subscription-interactive"
import { Badge } from "@/components/ui/badge"
import { format } from "date-fns"

const PRICE_IDS = {
  MONTHLY: process.env.NEXT_PUBLIC_MONTHLY_PRICE_ID!,
  ADDITIONAL_AGENT: process.env.NEXT_PUBLIC_ADDITIONAL_AGENT_PRICE_ID!,
}

export const SubscriptionLineItem = ({
  subscription,
}: {
  subscription: StripeSubscription
}) => {
  return (
    <div className="flex items-center gap-2 border-b pb-2">
      {subscription.id}
      {subscription.paymentStatus === "paid" && !subscription.canceledAt && (
        <Badge>Active</Badge>
      )}
      {subscription.paymentStatus === "payment_failed" && (
        <Badge variant="destructive">Payment Failed</Badge>
      )}
      {subscription.canceledAt && <Badge variant="secondary">Canceled</Badge>}
      {subscription.canceledAt ? (
        <p>
          You can access this until:{" "}
          {format(subscription.periodEnd, "MM/dd/yyyy")}
        </p>
      ) : (
        <p>Will renew on: {format(subscription.periodEnd, "MM/dd/yyyy")}</p>
      )}
      {subscription.priceId === PRICE_IDS.MONTHLY && <p>$2000.00</p>}
      {subscription.priceId === PRICE_IDS.ADDITIONAL_AGENT && <p>$750.00</p>}
      {subscription.priceId === PRICE_IDS.MONTHLY && (
        <p>
          <CancelSubscriptionButton
            subscriptionId={subscription.subscriptionId}
          />
        </p>
      )}
      {subscription.priceId === PRICE_IDS.ADDITIONAL_AGENT && (
        <p>
          <CancelAdditionalAgentButton
            subscriptionId={subscription.subscriptionId}
          />
        </p>
      )}
    </div>
  )
}
