import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertTriangleIcon } from "lucide-react"
import { CheckCircleIcon } from "@heroicons/react/24/outline"

export const SubscriptionAlert = ({
  success,
  addition,
}: {
  success?: "true" | "false"
  addition?: "hourly" | "free" | "monthly" | "agent" | "removeAgent"
}) => {
  if (success === undefined) {
    return null
  }

  if (success === "false") {
    return (
      <Alert size="xl" variant="destructive">
        <AlertTriangleIcon />
        <AlertTitle>Checkout Error</AlertTitle>
        <AlertDescription>
          There was an error during checkout, please try again.
        </AlertDescription>
      </Alert>
    )
  }

  if (success === "true") {
    if (addition === "hourly" || addition === "monthly") {
      return (
        <Alert size="xl" variant="newSubscription">
          <CheckCircleIcon />
          <AlertTitle>Success</AlertTitle>

          <AlertDescription>
            You have successfully upgraded to {addition} plan!
          </AlertDescription>
        </Alert>
      )
    }

    if (addition === "agent") {
      return (
        <Alert size="xl" variant="newSubscription">
          <CheckCircleIcon />
          <AlertTitle>Success</AlertTitle>
          <AlertDescription>
            You have successfully added a new agent!
          </AlertDescription>
        </Alert>
      )
    }

    if (addition === "removeAgent") {
      return (
        <Alert size="xl" variant="success">
          <CheckCircleIcon />
          <AlertTitle>Agent Plan Cancelled</AlertTitle>
          <AlertDescription>
            You have successfully removed an agent. You can still access this
            agent for the remainder of your payment period.
          </AlertDescription>
        </Alert>
      )
    }

    if (addition === "free") {
      return (
        <Alert size="xl" variant="success">
          <CheckCircleIcon />
          <AlertTitle>Subscription Cancelled</AlertTitle>
          <AlertDescription>
            You have successfully cancelled your subscription.
          </AlertDescription>
        </Alert>
      )
    }
  }
}
