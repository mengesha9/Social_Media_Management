import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionApprovalStates } from "@/types/agent"
import { cn } from "@/utils/ui/utils"
import { format } from "date-fns"
import { CalendarIcon, FilterXIcon } from "lucide-react"

export default function AgentActivityFilters() {
  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <h2 className="text-md font-semibold">Filter by status</h2>
      <div className="rounded-md border">
        <StatusFilters />
      </div>
      <h2 className="text-md font-semibold">Filter by date</h2>
      <div className="rounded-md border p-4">
        <DateFilters />
      </div>
      <ResetFilters />
    </div>
  )
}

const statusFilterOptions = [
  "approved",
  "rejected",
  "pending",
  "scheduled",
] satisfies ActionApprovalStates[]

const StatusFilters = () => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="flex flex-col gap-2 py-3">
      {statusFilterOptions.map((status) => (
        <label
          key={status}
          className="flex w-fit cursor-pointer items-center gap-4 px-4 py-1"
        >
          <Switch
            checked={filters.status.includes(status)}
            onCheckedChange={(e) =>
              e
                ? handleFiltersChange({
                    ...filters,
                    status: [...filters.status, status],
                  })
                : handleFiltersChange({
                    ...filters,
                    status: filters.status.filter((s) => s !== status),
                  })
            }
          />
          <p className={`text-sm font-medium`}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </p>
        </label>
      ))}
    </div>
  )
}

const DateFilters = () => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="flex flex-col">
        <p className="text-sm font-medium">From</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn(
                "justify-start text-left font-normal",
                !filters.startDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.startDate ? (
                format(filters.startDate, "PPP")
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.startDate}
              modifiers={{
                ...(filters.endDate ? { endDate: filters.endDate } : {}),
                ...(filters.startDate && filters.endDate
                  ? {
                      inBetween: (date) =>
                        date > filters.startDate! && date < filters.endDate!,
                      startDate: filters.startDate,
                    }
                  : {}),
              }}
              modifiersStyles={{
                endDate: {
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 40%, transparent)",
                  color: "var(--foreground)",
                  borderTopLeftRadius: filters.startDate ? "0px" : undefined,
                  borderBottomLeftRadius: filters.startDate ? "0px" : undefined,
                },
                startDate: {
                  borderTopRightRadius: "0px",
                  borderBottomRightRadius: "0px",
                },
                inBetween: {
                  borderRadius: "0px",
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 20%, transparent)",
                  color: "var(--foreground)",
                },
              }}
              onSelect={(date) => {
                if (date) {
                  // If endDate exists and is before the new startDate, clear it
                  if (filters.endDate && date > filters.endDate) {
                    handleFiltersChange({
                      ...filters,
                      startDate: date,
                      endDate: undefined,
                    })
                  } else {
                    handleFiltersChange({
                      ...filters,
                      startDate: date,
                    })
                  }
                }
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex flex-col">
        <p className="text-sm font-medium">Up to</p>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant={"outline"}
              className={cn(
                "justify-start text-left font-normal",
                !filters.endDate && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {filters.endDate ? (
                format(filters.endDate, "PPP")
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <Calendar
              mode="single"
              selected={filters.endDate}
              modifiers={{
                ...(filters.startDate ? { startDate: filters.startDate } : {}),
                ...(filters.startDate && filters.endDate
                  ? {
                      inBetween: (date) =>
                        date > filters.startDate! && date < filters.endDate!,
                      endDate: filters.endDate,
                    }
                  : {}),
              }}
              modifiersStyles={{
                startDate: {
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 40%, transparent)",
                  color: "var(--foreground)",
                  borderTopRightRadius: filters.endDate ? "0px" : undefined,
                  borderBottomRightRadius: filters.endDate ? "0px" : undefined,
                },
                endDate: {
                  borderTopLeftRadius: "0px",
                  borderBottomLeftRadius: "0px",
                },
                inBetween: {
                  borderRadius: "0px",
                  backgroundColor:
                    "color-mix(in srgb, var(--primary) 20%, transparent)",
                  color: "var(--foreground)",
                },
              }}
              onSelect={(date) => {
                if (date) {
                  // If startDate exists and is after the new endDate, clear it
                  if (filters.startDate && date < filters.startDate) {
                    handleFiltersChange({
                      ...filters,
                      startDate: undefined,
                      endDate: date,
                    })
                  } else {
                    handleFiltersChange({
                      ...filters,
                      endDate: date,
                    })
                  }
                }
              }}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}

const ResetFilters = () => {
  const { handleFiltersChange } = useAgentAnalytics()
  return (
    <Button
      variant="outline"
      onClick={() =>
        handleFiltersChange({
          status: statusFilterOptions,
          startDate: undefined,
          endDate: undefined,
        })
      }
    >
      <FilterXIcon className="h-4 w-4" />
      Clear filters
    </Button>
  )
}

// export function AgentActivityFiltersOld() {
//   const { handleFiltersChange } = useAgentAnalytics()
//   const handleClearFilters = () => {
//     handleFiltersChange({
//       actionType: ["like", "reply", "post", "repost"],
//       approvedStates: ["approved", "rejected", "pending"],
//       dateRange: {
//         from: undefined,
//         to: undefined,
//       },
//     })
//   }
//   return (
//     <div className="flex flex-col gap-4 rounded-lg border p-4">
//       <OperationTypeFilter />
//       <OperationApprovedFilter />
//       <OperationDateFilter />
//       <Button className="mt-4" variant="outline" onClick={handleClearFilters}>
//         <FilterXIcon className="h-4 w-4" />
//         Clear filters
//       </Button>
//     </div>
//   )
// }

// function OperationDateFilter() {
//   const { filters, handleFiltersChange, earliestActionDate, latestActionDate } =
//     useAgentAnalytics()
//   return (
//     <div className="flex flex-col gap-1">
//       <p className="text-sm font-medium">Filter by date range</p>
//       <Popover>
//         <PopoverTrigger asChild>
//           <Button
//             id="date"
//             variant={"outline"}
//             className={cn(
//               "justify-start text-left font-normal",
//               !filters.dateRange.from && "text-muted-foreground"
//             )}
//           >
//             <CalendarIcon />
//             {filters.dateRange.from ? (
//               filters.dateRange.to ? (
//                 <>
//                   {format(filters.dateRange.from, "LLL dd, y")} -{" "}
//                   {format(filters.dateRange.to, "LLL dd, y")}
//                 </>
//               ) : (
//                 format(filters.dateRange.from, "LLL dd, y")
//               )
//             ) : (
//               <span>Pick a date</span>
//             )}
//           </Button>
//         </PopoverTrigger>
//         <PopoverContent className="w-auto p-0" align="start">
//           <Calendar
//             initialFocus
//             mode="range"
//             disabled={
//               earliestActionDate && latestActionDate
//                 ? {
//                     before: earliestActionDate,
//                     after: latestActionDate,
//                   }
//                 : false
//             }
//             defaultMonth={filters.dateRange.from}
//             selected={filters.dateRange}
//             onSelect={(range) =>
//               handleFiltersChange({
//                 ...filters,
//                 dateRange: {
//                   from: range?.from,
//                   to: range?.to,
//                 },
//               })
//             }
//           />
//         </PopoverContent>
//       </Popover>
//     </div>
//   )
// }

// function OperationApprovedFilter() {
//   const { filters, handleFiltersChange } = useAgentAnalytics()
//   return (
//     <div className="flex flex-col gap-1">
//       <p className="text-sm font-medium">Filter by approval status</p>
//       <div className="flex flex-wrap gap-2">
//         <ActionTypeOption
//           checked={filters.approvedStates.includes("approved")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: [...filters.approvedStates, "approved"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: filters.approvedStates.filter(
//                   (state) => state !== "approved"
//                 ),
//               })
//             }
//           }}
//         >
//           <CheckIcon /> Approved
//         </ActionTypeOption>
//         <ActionTypeOption
//           checked={filters.approvedStates.includes("rejected")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: [...filters.approvedStates, "rejected"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: filters.approvedStates.filter(
//                   (state) => state !== "rejected"
//                 ),
//               })
//             }
//           }}
//         >
//           <XIcon /> Rejected
//         </ActionTypeOption>
//         <ActionTypeOption
//           checked={filters.approvedStates.includes("pending")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: [...filters.approvedStates, "pending"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 approvedStates: filters.approvedStates.filter(
//                   (state) => state !== "pending"
//                 ),
//               })
//             }
//           }}
//         >
//           <ClockIcon /> Pending
//         </ActionTypeOption>
//       </div>
//     </div>
//   )
// }

// function OperationTypeFilter() {
//   const { filters, handleFiltersChange } = useAgentAnalytics()
//   return (
//     <div className="flex flex-col gap-1">
//       <p className="text-sm font-medium">Filter by action type</p>
//       <div className="flex flex-wrap gap-2">
//         <ActionTypeOption
//           checked={filters.actionType.includes("like")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: [...filters.actionType, "like"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: filters.actionType.filter(
//                   (action) => action !== "like"
//                 ),
//               })
//             }
//           }}
//         >
//           <HeartIcon /> Likes
//         </ActionTypeOption>
//         <ActionTypeOption
//           checked={filters.actionType.includes("reply")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: [...filters.actionType, "reply"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: filters.actionType.filter(
//                   (action) => action !== "reply"
//                 ),
//               })
//             }
//           }}
//         >
//           <ReplyIcon /> Replies
//         </ActionTypeOption>
//         <ActionTypeOption
//           checked={filters.actionType.includes("post")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: [...filters.actionType, "post"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: filters.actionType.filter(
//                   (action) => action !== "post"
//                 ),
//               })
//             }
//           }}
//         >
//           <SendIcon /> Posts
//         </ActionTypeOption>
//         <ActionTypeOption
//           checked={filters.actionType.includes("repost")}
//           onChange={(e) => {
//             if (e) {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: [...filters.actionType, "repost"],
//               })
//             } else {
//               handleFiltersChange({
//                 ...filters,
//                 actionType: filters.actionType.filter(
//                   (action) => action !== "repost"
//                 ),
//               })
//             }
//           }}
//         >
//           <RepeatIcon /> Reposts
//         </ActionTypeOption>
//       </div>
//     </div>
//   )
// }

// export const ActionTypeOption = ({
//   children,
//   checked,
//   onChange,
// }: {
//   children: React.ReactNode
//   checked: boolean
//   onChange: (checked: boolean) => void
// }) => {
//   return (
//     <label
//       className={`cursor-pointer ${buttonVariants({ variant: checked ? "primary" : "outline" })}`}
//     >
//       <Checkbox
//         className="sr-only"
//         checked={checked}
//         onCheckedChange={onChange}
//       />
//       {children}
//     </label>
//   )
// }
