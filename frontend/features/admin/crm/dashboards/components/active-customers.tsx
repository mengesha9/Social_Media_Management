"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function ActiveCustomers() {
  return (
    <CustomerSegment
      title="Active Customers"
      description="Currently active customers"
      tooltip="All users with trial, standard, or pro plans"
      segment="active"
      badgeColor="bg-green-100 text-green-800"
      statusLabel="Active"
    />
  )
}