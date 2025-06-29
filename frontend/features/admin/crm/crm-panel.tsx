import React, { Suspense } from "react";
import { getCRMContacts } from "@/fetches/crm/getCRMContacts";
import { getCRMStats } from "@/fetches/crm/getCRMStats";
import CRMPanelClient from "./crm-panel-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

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

async function CRMCoreData() {
  const [contactsResult, statsResult] = await Promise.all([
    getCRMContacts(),
    getCRMStats(),
  ]);

  if (contactsResult.error || statsResult.error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-red-800 font-semibold">Error Loading CRM Data</h3>
        <p className="text-red-600 mt-2">{contactsResult.error || statsResult.error}</p>
      </div>
    );
  }

  return (
    <CRMPanelClient 
      initialContacts={contactsResult.data} 
      initialStats={statsResult.data}
      initialAnalyticsData={null}
      analyticsError={null}
      error={null}
    />
  );
}

export default async function CRMPanel() {
  return (
    <div className="p-6">
      <Suspense fallback={<CRMDataSkeleton />}>
        <CRMCoreData />
      </Suspense>
    </div>
  );
}
