"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function HistoricalCustomers() {
  return (
    <CustomerSegment
      title="Historical Customers"
      description="Active, churned, and paused customers"
      tooltip="Complete list of all active customers (trial, standard, or pro plans), churned customers, and paused customers."
      segment="historical"
      badgeColor="bg-blue-100 text-blue-800"
      statusLabel="All Time"
    />
  )
}