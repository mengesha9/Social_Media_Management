import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Invoice } from "@/lib/database/subscription/types"
import { formatCurrency } from "@/lib/database/subscription/utils"
import SectionWrapper from "../ui/section-wrapper"
import Stripe from "stripe"
import { format } from "date-fns"

const flatFee = "Squib Hourly Access (at $50.00 / month)"
const hourlyRate = "0 x Squib Hourly Access (at $0.28333 / month)"

export default function SectionBilling({
  invoice,
  weeklyUsageHours = 20,
}: {
  invoice: Stripe.UpcomingInvoice
  weeklyUsageHours: number
}) {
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
          <p className="text-sm text-gray-900">
            {format(new Date(invoice.period_end * 1000), "MM/dd/yyyy")}
          </p>
        </div>
        <div className="flex flex-row justify-between gap-2">
          <p className="text-sm font-medium text-gray-900">Accumulated Cost</p>
          <p className="text-sm text-gray-900">
            ${(invoice.total / 100).toFixed(2)}
          </p>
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
          {invoice.lines.data.map((item, index) => (
            <div key={index} className="grid grid-cols-10 gap-2 text-sm">
              <p className="col-span-4">
                {item.description === flatFee && "Monthly Charge"}
                {item.description === hourlyRate && "Hourly Charge"}
              </p>
              <p className="col-span-3">
                {item.description === flatFee && `$50.00 x 1`}
                {item.description === hourlyRate && `$0.283 x ${item.quantity}`}
              </p>
              <p className="col-span-3 flex justify-end">
                {format(new Date(item.period.end * 1000), "MM/dd/yyyy")}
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
