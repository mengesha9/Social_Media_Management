import SegmentCard from "@/components/new-dashboard/cards/segment-card"
import { Separator } from "@/components/new-dashboard/ui/separator"

export function SegmentBilling() {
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
            <p className="text-sm">$2,000</p>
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
            <li className="col-span-2 text-xs">Growth Plan</li>
            <li className="col-span-2 text-xs">$2,000 x 1</li>
            <li className="col-span-2 flex flex-row justify-end text-xs">
              05/01/2025
            </li>
            <li className="col-span-2 text-xs">Additional Agent</li>
            <li className="col-span-2 text-xs">$750 x 1</li>
            <li className="col-span-2 flex flex-row justify-end text-xs">
              05/01/2025
            </li>
            <li className="col-span-2 text-xs">Additional Agent</li>
            <li className="col-span-2 text-xs">$750 x 1</li>
            <li className="col-span-2 flex flex-row justify-end text-xs">
              05/02/2025
            </li>
          </ul>
        </div>
      </div>
    </SegmentCard>
  )
}
