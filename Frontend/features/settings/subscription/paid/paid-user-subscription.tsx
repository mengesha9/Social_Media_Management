import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { getStripeData } from "@/fetches/user/getStripeData"
import { UserInfo } from "@/types/user"
import { Suspense } from "react"
import PaidUserClient from "./paid-user-client"

export default function PaidUserSubscription({ user }: { user: UserInfo }) {
  return (
    <Suspense fallback={<PaidUserSubscriptionSkeleton />}>
      <PaidUserSubscriptionInner user={user} />
    </Suspense>
  )
}

interface PaidUserSubscriptionProps {
  user: UserInfo
}

async function PaidUserSubscriptionInner({ user }: PaidUserSubscriptionProps) {
  const { data, error } = await getStripeData()
  if (error || !data) {
    return <div>Error: {error || "Unknown error"}</div>
  }

  return <PaidUserClient initialUserData={user} initialStripeData={data} />
}

function PaidUserSubscriptionSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-2 md:gap-6">
      <div className="col-span-3 flex h-fit flex-col gap-2 md:col-span-2 md:gap-6">
        <div className="flex flex-col gap-4 rounded-md border p-2 md:gap-6 md:p-4">
          <div className="flex flex-col gap-3 max-md:px-2 max-md:pt-2">
            <div className="flex items-center gap-2">
              <p className="text-md font-medium">Current Plan</p>
              <Skeleton className="h-6 w-15" />
            </div>
            <Skeleton className="h-8 w-50 md:h-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 md:gap-4">
            <div className="flex flex-col gap-2 rounded-md border p-4">
              <p className="text-muted-foreground text-sm">Total Cost</p>
              <h5 className="flex flex-row items-start text-2xl font-medium">
                <span className="pt-1 text-sm">$</span>
                <Skeleton className="h-8 w-40" />
              </h5>
            </div>

            <div className="flex flex-col gap-2 rounded-md border p-4">
              <p className="text-muted-foreground text-sm">Running Agents</p>
              <h5 className="flex items-center text-2xl font-medium">
                <Skeleton className="h-8 w-10" /> /
                <Skeleton className="h-8 w-10" />
              </h5>
            </div>
          </div>

          <Button
            variant="destructive-outline"
            className="w-fit"
            disabled
            size="sm"
          >
            Cancel Subscription
          </Button>
        </div>
      </div>
      <div className="col-span-3 h-fit md:col-span-1">
        <div className="flex flex-col gap-6 rounded-md border p-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-medium">Billing</h2>
            <p className="text-muted-foreground text-sm">
              Here you can manage your billing details.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-row justify-between gap-2">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-5 w-20" />
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-4">
            <Skeleton className="h-6 w-57" />
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-10 gap-2 text-sm font-medium">
                <Skeleton className="col-span-4 h-5 w-12" />

                <Skeleton className="col-span-3 h-5" />

                <Skeleton className="col-span-3 h-5 w-20" />
              </div>
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={index}
                  className="grid grid-cols-10 gap-2 pb-1 text-sm"
                >
                  <Skeleton className="col-span-4 h-4" />

                  <Skeleton className="col-span-3 h-4 w-24" />

                  <Skeleton className="col-span-3 h-4 w-18" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
