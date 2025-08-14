"use client"

import React from "react"
import { HistoricalCustomers } from "./components/historical-customers"
import { ActiveCustomers } from "./components/active-customers"
import { ChurnedCustomers } from "./components/churned-customers"
import { PausedCustomers } from "./components/paused-customers"

export function CustomerDashboard() {
  return (
    <div className="space-y-6">
      {/* Customer Segments Grid - 2x2 grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <HistoricalCustomers />
        <ActiveCustomers />
        <ChurnedCustomers />
        <PausedCustomers />
      </div>
    </div>
  )
}