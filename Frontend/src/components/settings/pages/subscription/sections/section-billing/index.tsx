import Separator from "@/components/interface/separator/separator"
import { Progress } from "@/components/ui/progress"
import { Invoice } from "@/lib/database/subscription/types"
import SectionWrapper from "../ui/section-wrapper"
import { format } from "date-fns"
import CheckBadgeIcon from "@heroicons/react/24/outline/CheckBadgeIcon"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { HelpCircleIcon } from "lucide-react"

export default function SectionBilling({
  invoice,
  lastSunday = new Date(),
  nextSunday = new Date(),
  weeklyUsageMinutes = 0,
}: {
  invoice: Invoice
  lastSunday: Date
  nextSunday: Date
  weeklyUsageMinutes: number
}) {
  const totalAmount =
    invoice.items.reduce((acc, item) => acc + item.amount * item.quantity, 0) /
    100

  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Billing</h2>
        <p className="text-sm text-gray-500">
          Here you can manage your billing details.
        </p>
      </div>
      <div className="flex flex-col gap-1">
        {invoice.type === "hourly" && (
          <div className="flex flex-row justify-between gap-2">
            <p className="text-sm font-medium text-gray-900">
              Next Billing Date
            </p>
            <p className="text-sm text-gray-900">
              {invoice.type === "hourly" &&
                format(new Date(invoice.items[0].period_end), "MM/dd/yyyy")}
            </p>
          </div>
        )}
        <div className="flex flex-row justify-between gap-2">
          <p className="text-sm font-medium text-gray-900">Accumulated Cost</p>
          <p className="text-sm text-gray-900">${totalAmount.toFixed(2)}</p>
        </div>
      </div>
      {invoice.type === "hourly" && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-row justify-between gap-2">
            <div className="flex flex-row gap-1 items-center">
              <p className="text-xs text-gray-900">Weekly Usage Hours</p>
              <Tooltip>
                <TooltipTrigger asChild>
                  <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                </TooltipTrigger>
                <TooltipContent>
                  Calculated based on a 7 day window from last Sunday to next
                  Sunday ({format(lastSunday, "MMM. do")} -{" "}
                  {format(nextSunday, "MMM. do")})
                </TooltipContent>
              </Tooltip>
            </div>
            <span className="relative group">
              <p className="text-xs text-gray-900 group-hover:opacity-100 opacity-0 pointer-events-none transition-opacity duration-200 group-hover:delay-100">
                {weeklyUsageMinutes} / 2400 minutes
              </p>
              <p className="text-xs text-gray-900 absolute top-0 right-0 group-hover:opacity-0 transition-opacity duration-200 group-hover:delay-0 delay-100">
                {(weeklyUsageMinutes / 60).toFixed(2)} / 40
              </p>
            </span>
          </div>
          <Progress value={(weeklyUsageMinutes / 2400) * 100} />
        </div>
      )}
      <Separator />
      {invoice.items.length > 0 ? (
        <div className="flex flex-col gap-4">
          {invoice.type === "hourly" ? (
            <p className="text-md font-medium text-gray-900">Current Invoice</p>
          ) : (
            <p className="text-md font-medium text-gray-900">
              Upcoming Charges
            </p>
          )}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-10 gap-2 text-sm font-medium">
              <p className="col-span-4">Plan</p>
              <p className="col-span-3">Price x Quantity</p>
              <p className="col-span-3 flex justify-end">Billing Date</p>
            </div>
            {invoice.items.map((item, index) => (
              <div key={index} className="grid grid-cols-10 gap-2 text-sm">
                {item.amount === 28.33 ? (
                  <p className="col-span-4 flex items-center gap-1">
                    {item.description}
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        Usage is not reported in the invoice until the agent is
                        next stopped.
                      </TooltipContent>
                    </Tooltip>
                  </p>
                ) : (
                  <p className="col-span-4">{item.description}</p>
                )}
                <p className="col-span-3">
                  <span>
                    $
                    {item.amount === 28.33
                      ? "0.283"
                      : (item.amount / 100).toFixed(2)}
                  </span>
                  <span> x {item.quantity}</span>
                </p>
                <p className="col-span-3 flex justify-end">
                  {format(new Date(item.period_end), "MM/dd/yyyy")}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 items-center justify-center pb-2">
          <CheckBadgeIcon className="h-10 w-10 text-green-400" />
          <p className="text-md font-medium text-gray-900">
            No upcoming Charges
          </p>
        </div>
      )}

      {/* <Separator />
      <div className="flex flex-row justify-end">
        <Button variant="outline" size="sm">
          Download Invoice
        </Button>
      </div> */}
    </SectionWrapper>
  )
}
