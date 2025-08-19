"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function TrialUsers() {
  return (
    <CustomerSegment
      title="Trial Users"
      description="Users with trial plans"
      tooltip="Users with trial plans"
      segment="trial"
      badgeColor="bg-purple-100 text-purple-800"
      statusLabel="Trial"
    />
  )
}
