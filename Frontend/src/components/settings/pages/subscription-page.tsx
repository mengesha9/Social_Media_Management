import React from "react"

import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"

const SubscriptionPage = () => {
  return (
    <SectionLayout flexDirection="column" gap="md">
      <StandardHeader
        title="Subscription and Billing"
        subtitle="Manage your plan and payment details"
        size="xs"
        className="justify-between"
      >
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm">
            Upgrade plans
          </Button>
        </div>
      </StandardHeader>
    </SectionLayout>
  )
}

export default SubscriptionPage
