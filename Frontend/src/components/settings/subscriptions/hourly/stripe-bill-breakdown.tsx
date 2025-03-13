import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { getHourlyUserInvoice } from "@/features/stripe/stripe"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { format } from "date-fns"
import Stripe from "stripe"

export const StripeBillBreakdown = async ({ user }: { user: UserInfo }) => {
  const { data, error } = await getHourlyUserInvoice(user.stripeSubscriptionId!)

  if (error) {
    return <StripeBillBreakdownError />
  }

  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-4">
      <div>
        <p className="text-lg font-medium">Your next bill</p>
        <p className="text-sm text-muted-foreground">
          {/* Due: {format(user.subscription.endAt!, "MMM d, yyyy")} */}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        {data?.lines.data.map((item) => (
          <StripeBillItem key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}

const StripeBillItem = ({ item }: { item: Stripe.InvoiceLineItem }) => {
  return (
    <div className="flex gap-2 items-center">
      {item.amount === 5000 ? (
        <>
          <p>Monthly Fee</p>
          <p className="text-sm text-muted-foreground">1 - $50</p>
        </>
      ) : (
        <>
          <p>Usage charge</p>
          <p className="text-sm text-muted-foreground">
            {Math.ceil(((item.quantity || 0) / 60) * 100) / 100} hours - $
            {item.amount / 100}
          </p>
        </>
      )}
    </div>
  )
}

export const StripeBillBreakdownSkeleton = () => {
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-4">
      <div></div>
    </div>
  )
}

const StripeBillBreakdownError = () => {
  return (
    <div className="py-2 px-4 rounded bg-gray-50 border border-gray-200 flex flex-col gap-4">
      <div>
        <p className="text-lg font-medium">Your next bill</p>
      </div>
      <Alert variant="destructive">
        <AlertTitle>Error loading Stripe</AlertTitle>
        <AlertDescription>
          Please try again later or contact support
        </AlertDescription>
      </Alert>
    </div>
  )
}
