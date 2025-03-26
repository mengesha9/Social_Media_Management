"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormattedHourlyUsage } from "@/hooks/subscription/types/billing-types"
import { PlanDetails } from "@/hooks/subscription/types/plan-types"
import { CreditCardIcon } from "@heroicons/react/24/outline"

interface BillingPanelProps {
  planDetails: PlanDetails
  hourlyUsage: FormattedHourlyUsage | null
  isCancelled: boolean
}

export default function BillingPanel({
  planDetails,
  hourlyUsage,
  isCancelled
}: BillingPanelProps) {
  const isHourly = planDetails.plan === "basic"
  const isMonthly = planDetails.plan === "growth"
  
  // Format dates for better display
  const formatDate = (date: Date | string | undefined) => {
    if (!date) return "N/A"
    const dateObj = typeof date === "string" ? new Date(date) : date
    return dateObj.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric"
    })
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center">
          <CreditCardIcon className="w-5 h-5 mr-2" />
          Billing Summary
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Payment Information */}
          <div>
            <h3 className="text-sm font-medium mb-2">Payment Information</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="text-gray-500">Plan</div>
              <div>{planDetails.plan === "basic" ? "Hourly Plan" : "Monthly Plan"}</div>
              
              <div className="text-gray-500">Status</div>
              <div className={isCancelled ? "text-red-500" : "text-green-500"}>
                {isCancelled ? "Cancelled" : "Active"}
              </div>
              
              <div className="text-gray-500">Next payment</div>
              <div>{formatDate(planDetails.nextPaymentDate)}</div>
              
              {isHourly && (
                <>
                  <div className="text-gray-500">Current usage</div>
                  <div>
                    {hourlyUsage ? `$${hourlyUsage.totalAmount.toFixed(2)}` : "N/A"}
                  </div>
                </>
              )}
              
              {isMonthly && (
                <>
                  <div className="text-gray-500">Monthly fee</div>
                  <div>$2,000.00</div>
                  
                  <div className="text-gray-500">Additional agents</div>
                  <div>
                    {planDetails.agents && planDetails.agents > 1
                      ? `${planDetails.agents - 1} × $750.00`
                      : "None"}
                  </div>
                </>
              )}
            </div>
          </div>
          
          {/* Cancellation message if applicable */}
          {isCancelled && (
            <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-md text-sm text-red-700">
              Your subscription has been cancelled but will remain active until the end of your current billing period.
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
} 