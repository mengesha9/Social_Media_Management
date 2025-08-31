"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function StandardUsers() {
  return (
    <CustomerSegment
      title="Standard Users"
      description="Users with standard plans"
      tooltip="Users with standard plans"
      segment="standard"
      badgeColor="bg-gray-100 text-gray-800"
      statusLabel="Standard"
    />
  )
}
