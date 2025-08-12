"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PendingAssignmentsTable } from "./components/pending-assignments-table";
import { AssignmentStatsWidget } from "./components/assignment-stats-widget";
import { UnassignedMeetingsTable } from "./components/unassigned-meetings-table";
import { AssignedMeetingsTable } from "./components/assigned-meetings-table";

export function MeetingAssignmentsPanel() {
  const [activeTab, setActiveTab] = useState("pending");

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Meeting Assignments</h2>
        <AssignmentStatsWidget />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">Pending Review</TabsTrigger>
          <TabsTrigger value="unassigned">Unassigned Meetings</TabsTrigger>
          <TabsTrigger value="assigned">All Assignments</TabsTrigger>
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
  );
}