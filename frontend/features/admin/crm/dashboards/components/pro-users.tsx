"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function ProUsers() {
  return (
    <CustomerSegment
      title="Pro Users"
      description="Users with pro plans"
      tooltip="Users with pro plans"
      segment="pro"
      badgeColor="bg-blue-100 text-blue-800"
      statusLabel="Pro"
    />
  )
}
