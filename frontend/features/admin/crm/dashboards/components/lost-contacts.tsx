"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function LostContacts() {
  return (
    <CustomerSegment
      title="Lost Contacts"
      description="Contacts marked as lost or do not contact"
      tooltip="Contacts in HubSpot that are marked lost or do not contact"
      segment="lost"
      badgeColor="bg-gray-100 text-gray-800"
      statusLabel="Lost"
    />
  )
}