import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import SecuritySettings from "@/features/settings/security/security-settings"
import React from "react"

export const dynamic = "force-dynamic"

export default function page() {
  return (
    <div className="flex flex-grow flex-col gap-3">
      <EmailVerifyAlert />
      <SecuritySettings />
    </div>
  )
}
