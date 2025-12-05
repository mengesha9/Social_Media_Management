import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getFlaggedActions } from "@/lib/server/flagged-actions"
import { Suspense } from "react"
import FlaggedActionsPanelClient from "./flagged-actions-panel-client"

function FlaggedActionsSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="border-border/40 bg-muted/40 animate-pulse rounded-lg border p-4"
        />
      ))}
    </div>
  )
}

export default async function FlaggedActionsPanel() {
  const isAdmin = await checkIsAdmin()
  if (!isAdmin) {
    return null
  }

  const initial = await getFlaggedActions()

  return (
    <Suspense fallback={<FlaggedActionsSkeleton />}>
      <FlaggedActionsPanelClient
        initialActions={initial.actions}
        initialMeta={{
          page: initial.page,
          pageSize: initial.pageSize,
          totalCount: initial.totalCount,
          client: "all",
          type: "all",
        }}
      />
    </Suspense>
  )
}
