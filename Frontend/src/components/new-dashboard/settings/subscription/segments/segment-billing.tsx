import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Separator } from "@/components/new-dashboard/ui/separator"
import { Invoice } from "@/new-src/actions/types/subscription"
import { formatCurrency, formatDate } from "@/new-src/utils/helper"
import { Fragment } from "react"

export function SegmentBilling({
  totalAmount,
  billingInfo,
}: {
  totalAmount: number
  billingInfo: Invoice
}) {
  return (
    <SegmentCard className="p-4 gap-6">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Payment Information</h3>
        <p className="text-sm text-gray-500">
          Here you can manage your billing information.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <ul className="w-full flex flex-col gap-2">
          <li className="flex flex-row justify-between">
            <p className="text-sm font-medium">Accumulated Cost</p>
            <p className="text-sm">{formatCurrency(totalAmount)}</p>
          </li>
        </ul>
        <Separator />
        <div className="flex flex-col gap-4">
          <h5 className="text-sm font-medium">Billing History</h5>
          <ul className="grid grid-cols-6 gap-2">
            <li className="col-span-2 text-xs font-medium">Item</li>
            <li className="col-span-2 text-xs font-medium">
              Pricing x Quantity
            </li>
            <li className="col-span-2 flex flex-row justify-end text-xs font-medium">
              Billing Date
            </li>
            {billingInfo.items.map((item, index) => (
              <Fragment key={index}>
                <li className="col-span-2 text-xs">{item.description}</li>
                <li className="col-span-2 text-xs">
                  {formatCurrency(item.amount / 100)} x {item.quantity}
                </li>
                <li className="col-span-2 text-xs flex flex-row justify-end">
                  {formatDate(item.period_end)}
                </li>
              </Fragment>
            ))}
          </ul>
        </div>
      </div>
    </SegmentCard>
  )
}
