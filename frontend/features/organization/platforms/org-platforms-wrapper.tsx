import { Separator } from "@/components/ui/separator"
import getOrganizationCredentials from "@/fetches/organization/getOrganizationCredentials"
import OrgClearPlatforms from "./org-clear-platforms"
import OrgCredentialsSettings from "./org-credentials-settings"

export default async function OrgPlatformsWrapper() {
  const { data, error } = await getOrganizationCredentials()

  if (error || !data) {
    return <div>Error loading organization platform settings: {error}</div>
  }

  if (!data.canManageCredentials) {
    return (
      <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-4">
        <p className="text-sm text-yellow-600 dark:text-yellow-400">
          You do not have permission to manage organization credentials. Only owners and admins can
          view and modify platform settings.
        </p>
      </div>
    )
  }

  return (
    <>
      <OrgCredentialsSettings
        credentials={data.credentials}
        agents={data.agents}
        canManageCredentials={data.canManageCredentials}
      />
      <Separator />
      <div className="flex items-center gap-2">
        <OrgClearPlatforms credentials={data.credentials} />
      </div>
    </>
  )
}
