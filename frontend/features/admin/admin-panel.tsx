import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UserInfo } from "@/types/user"
import React, { Suspense } from "react"
import CRMPanel from "./crm/crm-panel"
import AgentManagementClient from "./agent-management/agent-management-client"
import AgentManagement from "./agent-management/agent-management"

export default function AdminPanel({ user }: { user: UserInfo }) {
  return (
    <div className="flex flex-col gap-2">
      <DialogHeader className="flex flex-col gap-1">
        <DialogTitle className="font-display text-2xl">Admin Panel</DialogTitle>
        <DialogDescription>
          You are logged in at {user.fullName}, ({user.email})
        </DialogDescription>
      </DialogHeader>
      <Tabs defaultValue="crm_analytics">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="agent_management">Agents</TabsTrigger>
          <TabsTrigger value="crm_analytics">CRM</TabsTrigger>
        </TabsList>
        <div className="max-h-[70vh] overflow-y-scroll">
          <TabsContent value="overview">Overview</TabsContent>
          <TabsContent value="agent_management">
            <Suspense fallback={<div>Loading Agent Management...</div>}>
              <AgentManagement />
            </Suspense>
          </TabsContent>
          <TabsContent value="crm_analytics">
            <Suspense fallback={<div>Loading CRM...</div>}>
              <CRMPanel />
            </Suspense>
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}
