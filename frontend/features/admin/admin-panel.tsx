import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserInfo } from "@/types/user"
import { Suspense } from "react"
import CRMPanel from "./crm/crm-panel"
import FlaggedActionsPanel from "./flagged/flagged-actions-panel"
import QuietHoursPanel from "./quiet-hours/quiet-hours-panel"

export default function AdminPanel({ user }: { user: UserInfo }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Admin Panel</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          You are logged in as {user.fullName} ({user.email})
        </p>
      </div>

      <div className="space-y-6">
        <Tabs defaultValue="crm_analytics" className="flex flex-col">
          <TabsList className="w-fit overflow-x-auto">
            <TabsTrigger value="crm_analytics">Dashboards</TabsTrigger>
            <TabsTrigger value="flagged_actions">Flagged Actions</TabsTrigger>
            <TabsTrigger value="quiet_hours">Quiet Hours</TabsTrigger>
          </TabsList>
          <TabsContent value="crm_analytics">
            <Suspense fallback={<div>Loading CRM...</div>}>
              <CRMPanel user={user} />
            </Suspense>
          </TabsContent>
          <TabsContent value="flagged_actions">
            <Suspense fallback={<div>Loading flagged actions...</div>}>
              <FlaggedActionsPanel />
            </Suspense>
          </TabsContent>
          <TabsContent value="quiet_hours">
            <Suspense fallback={<div>Loading quiet hours...</div>}>
              <QuietHoursPanel />
            </Suspense>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
