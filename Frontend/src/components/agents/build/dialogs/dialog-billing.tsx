"use client"

import React from "react"

import BillingDisplay from "@/features/agents/components/billing-display"
import { AgentSetup } from "@/hooks/use-setup"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import StandardBadge from "@/components/interface/badge/standard-badge"

interface DialogBillingProps {
  isOpen: boolean
  toggleOpen: () => void
  agentSetup: AgentSetup
  onComplete: () => void
}

const DialogBilling = ({
  isOpen,
  toggleOpen,
  agentSetup,
  onComplete,
}: DialogBillingProps) => {
  const displayOptions = {
    back: false,
    skip: false,
  }

  return (
    <Dialog open={isOpen} onOpenChange={toggleOpen}>
      <DialogTitle className="hidden">Payment pending</DialogTitle>
      <DialogDescription className="hidden">
        This is the payment successful dialog
      </DialogDescription>
      <DialogContent className="flex flex-col max-w-screen-lg">
        <StandardBadge type="warning">Pending Payment</StandardBadge>
        <h3 className="text-xl font-semibold">Pricing and payment</h3>
        <p className="text-sm text-gray-500">Subscribe to</p>
        <BillingDisplay
          agentSetup={agentSetup}
          onSuccess={onComplete}
          display={displayOptions}
        />
        <span className="text-xs font-light text-gray-400">
          You will be redirected to checkout.
        </span>
      </DialogContent>
    </Dialog>
  )
}

export default DialogBilling
