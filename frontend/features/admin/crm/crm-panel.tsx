import React, { Suspense } from "react"
import CRMPanelClient from "./crm-panel-client"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { UserInfo } from "@/types/user"

// Skeleton components for loading states
function CRMDataSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <div className="bg-muted h-4 animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="bg-muted h-8 animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <div className="bg-muted h-6 w-48 animate-pulse rounded" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="bg-muted h-12 animate-pulse rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// Remove server-side data fetching and let client handle it
function CRMCoreData({ user }: { user: UserInfo }) {
  return <CRMPanelClient user={user} />
}

export default async function CRMPanel({ user }: { user: UserInfo }) {
  return (
    <div className="p-0 sm:p-6">
      <Suspense fallback={<CRMDataSkeleton />}>
        <CRMCoreData user={user} />
      </Suspense>
    </div>
  )
}
