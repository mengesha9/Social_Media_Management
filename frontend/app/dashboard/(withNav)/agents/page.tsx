import EmailVerifyAlert from "@/features/accounts/email-verify-alert/email-verify-alert"
import AgentsPage from "@/features/agents-page/agents-page"
import { AgentsPageSkeleton } from "@/features/agents-page/agents-page"
import { Suspense } from "react"

export default function page() {
  return (
    <div className="flex flex-col gap-3">
      <EmailVerifyAlert />
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">Agents</h2>
          <p className="text-muted-foreground text-sm mt-1">Manage and monitor your AI agents</p>
        </div>
        <Suspense fallback={<AgentsPageSkeleton />}>
          <AgentsPage />
        </Suspense>
      </div>
    </div>
  )
}
