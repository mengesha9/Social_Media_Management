"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function PausedCustomers() {
  return (
    <CustomerSegment
      title="Paused Customers"
      description="Customers with paused subscriptions"
      tooltip="Free plan users who signed up but haven't activated their trial yet."
      segment="paused"
      badgeColor="bg-amber-100 text-amber-800"
      statusLabel="Paused"
    />
  )
}