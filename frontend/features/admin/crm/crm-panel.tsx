import React, { Suspense } from "react";
import { getCRMDashboardDataClient } from "@/fetches/crm/getCRMDashboardData";
import CRMPanelClient from "./crm-panel-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { UserInfo } from "@/types/user";

// Skeleton components for loading states
function CRMDataSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[...Array(2)].map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <div className="h-4 bg-muted rounded animate-pulse" />
            </CardHeader>
            <CardContent>
              <div className="h-8 bg-muted rounded animate-pulse" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <div className="h-6 bg-muted rounded animate-pulse w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-muted rounded animate-pulse" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Remove server-side data fetching and let client handle it
function CRMCoreData({ user }: { user: UserInfo }) {
  return (
    <CRMPanelClient 
      initialContacts={null}
      initialStats={null}
      initialAnalyticsData={null}
      analyticsError={null}
      error={null}
      user={user}
    />
  );
}

export default async function CRMPanel({ user }: { user: UserInfo }) {
  return (
    <div className="p-6">
      <Suspense fallback={<CRMDataSkeleton />}>
        <CRMCoreData user={user} />
      </Suspense>
    </div>
  );
}
