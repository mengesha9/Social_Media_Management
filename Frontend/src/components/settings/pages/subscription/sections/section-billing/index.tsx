import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Invoice } from "@/lib/database/subscription/types"
import { formatCurrency, formatDate } from "@/lib/database/subscription/utils"
import SectionWrapper from "../ui/section-wrapper"

export default function SectionBilling({
  nextBillingDate,
  totalCost,
  invoice,
  weeklyUsageHours,
}: {
  nextBillingDate?: string
  totalCost?: string
  invoice?: Invoice
  weeklyUsageHours?: number
}) {
  if (!invoice || !nextBillingDate || !totalCost) return null

  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Billing</h2>
        <p className="text-sm text-gray-500">
          Here you can manage your billing details.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex flex-row justify-between gap-2">
          <p className="text-sm font-medium text-gray-900">Next Billing Date</p>
          <p className="text-sm text-gray-900">{formatDate(nextBillingDate)}</p>
        </div>
        <div className="flex flex-row justify-between gap-2">
          <p className="text-sm font-medium text-gray-900">Accumulated Cost</p>
          <p className="text-sm text-gray-900">${totalCost}</p>
        </div>
      </div>
      {weeklyUsageHours && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-row justify-between gap-2">
            <p className="text-xs text-gray-900">Weekly Usage Hours</p>
            <p className="text-xs text-gray-900">{weeklyUsageHours} / 40</p>
          </div>
          <Progress value={(weeklyUsageHours / 40) * 100} />
        </div>
      )}
      <Separator />
      <div className="flex flex-col gap-4">
        <p className="text-md font-medium text-gray-900">Current Invoice</p>
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-10 gap-2 text-sm font-medium">
            <p className="col-span-4">Plan</p>
            <p className="col-span-3">Price x Quantity</p>
            <p className="col-span-3 flex justify-end">Billing Date</p>
          </div>
          {invoice.items.map((item, index) => (
            <div key={index} className="grid grid-cols-10 gap-2 text-sm">
              <p className="col-span-4">{item.name}</p>
              <p className="col-span-3">
                {formatCurrency(item.price)} x {item.quantity}
              </p>
              <p className="col-span-3 flex justify-end">
                {formatDate(item.billingDate)}
              </p>
            </div>
          ))}
        </div>
      </div>
      <Separator />
      <div className="flex flex-row justify-end">
        <Button variant="outline" size="sm">
          Download Invoice
        </Button>
      </div>
    </SectionWrapper>
  )
}
