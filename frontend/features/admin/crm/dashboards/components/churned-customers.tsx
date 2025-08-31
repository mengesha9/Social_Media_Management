"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function ChurnedCustomers() {
  return (
    <CustomerSegment
      title="Churned Customers"
      description="Former customers who have churned"
      tooltip="Free plan users who previously had a paid subscription."
      segment="churned"
      badgeColor="bg-red-100 text-red-800"
      statusLabel="Churned"
    />
  )
}