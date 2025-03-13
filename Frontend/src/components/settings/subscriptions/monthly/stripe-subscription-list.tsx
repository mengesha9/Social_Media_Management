import { getStripeSubscriptions } from "@/lib/database/user/getStripeSubscriptions"
import { SubscriptionLineItem } from "./stripe-subscription-line-item"

export const StripeSubscriptionList = async ({
  userId,
}: {
  userId: string
}) => {
  const subscriptions = await getStripeSubscriptions(userId)
  if (subscriptions.error) {
    return <div>Error fetching subscriptions</div>
  }
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-2">
      <p className="text-lg font-medium">Subscriptions</p>
      <div className="flex flex-col gap-2">
        {subscriptions.data.map((subscription) => (
          <SubscriptionLineItem
            key={subscription.id}
            subscription={subscription}
          />
        ))}
      </div>
    </div>
  )
}
