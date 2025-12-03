import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import { CredentialsSettingsSkeleton } from "@/features/settings/platforms/credentials-settings-skeleton"
import PlatformsSettingsWrapper from "@/features/settings/platforms/platforms-settings-wrapper"
import { Suspense } from "react"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Platform settings</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage the platforms you are signed into
          </p>
        </div>
        <EmailVerifyAlert />
        <Suspense fallback={<CredentialsSettingsSkeleton />}>
          <PlatformsSettingsWrapper />
        </Suspense>
      </div>
    </div>
  )
}
