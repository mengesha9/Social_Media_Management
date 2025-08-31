"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function FreeUsers() {
  return (
    <CustomerSegment
      title="Free Users"
      description="Users with free plans"
      tooltip="Users with free plans"
      segment="free"
      badgeColor="bg-gray-100 text-gray-800"
      statusLabel="Free"
    />
  )
}
