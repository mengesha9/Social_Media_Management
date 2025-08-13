import { Tabs, TabsContent } from "@/components/ui/tabs"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import CRMPanel from "./crm/crm-panel"

export default function AdminPanel({ user }: { user: UserInfo }) {
  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-bold">Admin Panel</h1>
          <p className="text-muted-foreground">
            You are logged in as {user.fullName} ({user.email})
          </p>
        </div>
        <Tabs defaultValue="crm_analytics" className="flex flex-col">
          <TabsContent value="crm_analytics">
            <Suspense fallback={<div>Loading CRM...</div>}>
              <CRMPanel user={user} />
            </Suspense>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
