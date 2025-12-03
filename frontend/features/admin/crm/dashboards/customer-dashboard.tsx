"use client"

import { ActiveCustomers } from "./components/active-customers"
import { ChurnedCustomers } from "./components/churned-customers"
import { FreeUsers } from "./components/free-users"
import { HistoricalCustomers } from "./components/historical-customers"
import { LostContacts } from "./components/lost-contacts"
import { PausedCustomers } from "./components/paused-customers"
import { ProUsers } from "./components/pro-users"
import { RunningAgents } from "./components/running-agents"
import { StandardUsers } from "./components/standard-users"
import { TrialUsers } from "./components/trial-users"

export function CustomerDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <HistoricalCustomers />
        <ActiveCustomers />
        <ChurnedCustomers />
        <PausedCustomers />
        <LostContacts />
        <FreeUsers />
        <ProUsers />
        <TrialUsers />
        <StandardUsers />
        <RunningAgents />
      </div>
    </div>
  )
}
