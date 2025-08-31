import { Tabs, TabsContent } from "@/components/ui/tabs"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import CRMPanel from "./crm/crm-panel"

export default function AdminPanel({ user }: { user: UserInfo }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Admin Panel</h2>
        <p className="text-muted-foreground text-sm mt-1">
          You are logged in as {user.fullName} ({user.email})
        </p>
      </div>
      
      <div className="space-y-6">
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
