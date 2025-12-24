import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import InvitesList from "@/features/agency/invites-list"
import getUserBuckets from "@/fetches/user/getUserBuckets"
import { flowgladServer } from "@/lib/flowglad"
import { UserInfo } from "@/types/user"
import { InfoIcon } from "lucide-react"
import ActivateBucket from "./activate-bucket"
import AgencyBucket from "./agency-bucket"

interface AgencyOverviewProps {
  user: UserInfo<{ withAgents: true; withCredentials: true; withOrganization: true }>
}

export default async function AgencyOverview({ user }: AgencyOverviewProps) {
  const { data: buckets, error, isOrgAdmin } = await getUserBuckets()

  let currentSubscriptions: any[] | undefined
  if (isOrgAdmin) {
    try {
      const billing = await flowgladServer.getBilling()
      currentSubscriptions = billing.currentSubscriptions
    } catch (billingError) {
      console.error("Error fetching billing info:", billingError)
    }
  }

  if (error || buckets === null) {
    console.error(error)
    return (
      <div className="bg-card flex flex-col rounded-lg border p-3 md:p-4">
        <p className="text-muted-foreground">Error fetching buckets, check console</p>
      </div>
    )
  }

  const unusedBuckets = isOrgAdmin
    ? (currentSubscriptions?.filter((subscription) =>
        (subscription.metadata?.plan as string).includes("agency"),
      ).length ?? 0) - (buckets.length ?? 0)
    : 0

  console.log("isOrgAdmin", buckets)
  return (
    <div className="bg-background-elevated flex flex-col rounded-lg border p-3 md:p-4">
      <span className="inline-flex items-center gap-2">
        <h2 className="font-display text-xl font-medium">Your Clients</h2>
        <Tooltip>
          <TooltipTrigger>
            <InfoIcon className="size-4" />
          </TooltipTrigger>
          <TooltipContent>
            <p>Something here explaining how each bucket is like a single client idk.</p>
          </TooltipContent>
        </Tooltip>
      </span>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        {buckets.map((bucket) => (
          <AgencyBucket key={bucket.id} bucket={bucket} user={user} />
        ))}
        {isOrgAdmin &&
          Array.from({ length: unusedBuckets }).map((_, index) => (
            <ActivateBucket key={`${index}-available-bucket`} />
          ))}
        {isOrgAdmin && unusedBuckets === 0 && (
          <div className="bg-background-elevated flex flex-col rounded-lg border p-3 md:p-4">
            <p className="text-muted-foreground">Todo: add more bucket button</p>
          </div>
        )}
      </div>

      <div className="mt-6">
        <InvitesList canManageInvites={isOrgAdmin} />
      </div>
    </div>
  )
}
