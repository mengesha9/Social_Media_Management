"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useState } from "react"
import { AssignedMeetingsTable } from "./components/assigned-meetings-table"
import { AssignmentStatsWidget } from "./components/assignment-stats-widget"
import { PendingAssignmentsTable } from "./components/pending-assignments-table"
import { UnassignedMeetingsTable } from "./components/unassigned-meetings-table"

export function MeetingAssignmentsPanel() {
  const [activeTab, setActiveTab] = useState("pending")

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-semibold">Meeting Assignments</h2>
        <AssignmentStatsWidget />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 gap-1">
          <TabsTrigger value="pending" className="px-4 py-2">
            Pending Review
          </TabsTrigger>
          <TabsTrigger value="unassigned" className="px-4 py-2">
            Unassigned Meetings
          </TabsTrigger>
          <TabsTrigger value="assigned" className="px-4 py-2">
            All Assignments
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6">
          <PendingAssignmentsTable />
        </TabsContent>

        <TabsContent value="unassigned" className="mt-6">
          <UnassignedMeetingsTable />
        </TabsContent>

        <TabsContent value="assigned" className="mt-6">
          <AssignedMeetingsTable />
        </TabsContent>
      </Tabs>
    </div>
  )
}
