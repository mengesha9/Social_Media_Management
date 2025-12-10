import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import OrgPlatformsWrapper from "@/features/organization/platforms/org-platforms-wrapper"
import { CredentialsSettingsSkeleton } from "@/features/settings/platforms/credentials-settings-skeleton"
import { Suspense } from "react"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Organization Platform Settings</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage the platforms connected to your organization
          </p>
        </div>
        <EmailVerifyAlert />
        <Suspense fallback={<CredentialsSettingsSkeleton />}>
          <OrgPlatformsWrapper />
        </Suspense>
      </div>
    </div>
  )
}
