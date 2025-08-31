"use client"

import React from "react"
import { HistoricalCustomers } from "./components/historical-customers"
import { ActiveCustomers } from "./components/active-customers"
import { ChurnedCustomers } from "./components/churned-customers"
import { PausedCustomers } from "./components/paused-customers"
import { LostContacts } from "./components/lost-contacts"
import { FreeUsers } from "./components/free-users"
import { ProUsers } from "./components/pro-users"
import { TrialUsers } from "./components/trial-users"
import { StandardUsers } from "./components/standard-users"
import { RunningAgents } from "./components/running-agents"

export function CustomerDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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