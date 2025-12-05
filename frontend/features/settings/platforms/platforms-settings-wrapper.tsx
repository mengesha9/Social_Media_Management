import { Separator } from "@/components/ui/separator"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import ClearPlatforms from "./clear-platforms"
import CredentialsSettings from "./credentials-settings"

export default async function PlatformsSettingsWrapper() {
  const { data, error } = await getUserInfo({ withCredentials: true, withAgents: true })

  if (error || !data) {
    return <div>Error loading platform settings</div>
  }

  return (
    <>
      <CredentialsSettings user={data as any} />
      <Separator />
      <div className="flex items-center gap-2">
        <ClearPlatforms user={data as any} />
      </div>
    </>
  )
}
