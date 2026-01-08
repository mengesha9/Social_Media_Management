import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import getUserBuckets from "@/fetches/user/getUserBuckets"
import { flowgladServer } from "@/lib/flowglad"
import { UserInfo } from "@/types/user"
import { InfoIcon } from "lucide-react"
import AddBucketButton from "./add-bucket-button"
import AgencyOverviewClientWrapper from "./agency-overview-client-wrapper"

interface AgencyOverviewProps {
  user: UserInfo<{
    withAgents: true
    withCredentials: true
    withOrganization: true
    withAgencyRole: true
  }>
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

  if (buckets.length === 0 && unusedBuckets === 0) {
    return (
      <div className="bg-background-elevated flex flex-col rounded-lg border p-3 md:p-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <h2 className="font-display text-xl font-medium">Buckets</h2>
            <Tooltip>
              <TooltipTrigger>
                <InfoIcon className="size-4" />
              </TooltipTrigger>
              <TooltipContent>
                <p>
                  Buckets represent client workspaces. Each bucket can contain multiple agents for a
                  single client.
                </p>
              </TooltipContent>
            </Tooltip>
          </span>
          {isOrgAdmin && <AddBucketButton />}
        </div>
        <div className="mt-3 py-8 text-center">
          <p className="text-muted-foreground">
            No buckets yet. Create your first bucket to get started.
          </p>
        </div>
      </div>
    )
  }

  return (
    <AgencyOverviewClientWrapper
      buckets={buckets}
      user={user}
      initialBucketIndex={0}
      isOrgAdmin={isOrgAdmin}
      unusedBuckets={unusedBuckets}
    />
  )
}
