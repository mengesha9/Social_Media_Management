import { Separator } from "@/components/ui/separator"
import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import ClearPlatforms from "@/features/settings/platforms/clear-platforms"
import CredentialsSettings from "@/features/settings/platforms/credentials-settings"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React from "react"

export default async function page() {
  const { data, error } = await getUserInfo({ withCredentials: true, withAgents: true })

  if (error || !data) {
    return <div>Error</div>
  }

  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <div className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col">
          <h2 className="text-2xl font-medium">Platform Settings</h2>
          <p className="text-muted-foreground text-sm">Manage the platforms you are signed in to</p>
        </div>
        <Separator />
        <CredentialsSettings user={data as any} />
        <Separator />
        <div className="flex items-center gap-2">
          <ClearPlatforms user={data as any} />
        </div>
      </div>
    </div>
  )
}
