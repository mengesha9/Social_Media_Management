import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionApprovalStates } from "@/types/agent"
import { cn } from "@/utils/ui/utils"
import { format } from "date-fns"
import {
  ArrowDownWideNarrowIcon,
  CalendarIcon,
  ChevronRightIcon,
  FilterXIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Checkbox } from "@/components/ui/checkbox"
import {
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SelectItem } from "@/components/ui/select"
import { Select } from "@/components/ui/select"

export default function AgentActivityFilters({
  view = "desktop",
}: {
  view: "mobile" | "desktop"
}) {
  return (
    <div
      className={`${view === "mobile" ? "" : "bg-background-elevated rounded-lg border p-3.5 xl:p-4"} flex flex-col gap-2 xl:gap-4`}
    >
      {view === "desktop" && <h2 className="text-xl font-semibold">Filters</h2>}
      <Accordion type="multiple">
        <StatusFilters view={view} />
        <DateFilters view={view} />
        <AgentActivitySort view={view} />
      </Accordion>
      {view === "desktop" && <ResetFilters />}
    </div>
  )
}

export const statusFilterOptions = [
  "approved",
  "rejected",
  "pending",
  "scheduled",
] satisfies ActionApprovalStates[]

const StatusFilters = ({ view }: { view: "mobile" | "desktop" }) => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  const changedFilters = statusFilterOptions.filter((status) => {
    if (!filters.status.includes(status)) {
      return true
    }
    return false
  })
  return (
    <AccordionItem
      value="status"
      className={`${view === "mobile" && "animate-pop-up-in"} group`}
      style={{ animationDelay: "0.22s" }}
    >
      <AccordionTrigger asChild>
        <div className="hover:text-foreground hover:bg-accent text-muted-foreground group-data-[state=open]:text-foreground flex cursor-pointer items-center justify-between rounded-md px-2 transition-colors duration-75">
          <div className="flex items-center gap-2">
            <ChevronRightIcon className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-90" />
            <h2 className="text-base font-semibold">Status</h2>
          </div>
          {changedFilters.length > 0 && (
            <button
              onClick={(e) => {
                e.preventDefault()
                handleFiltersChange({
                  ...filters,
                  status: statusFilterOptions,
                })
              }}
              className="text-muted-foreground bg-accent hover:text-foreground hover:bg-border flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-0.5 transition-colors duration-75"
            >
              <XCircleIcon className="h-4 w-4" />
              {changedFilters.length}
            </button>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="bg-card rounded-md border p-3">
          <div className="flex flex-col gap-1">
            {statusFilterOptions.map((status) => (
              <label
                key={status}
                className="flex w-fit cursor-pointer items-center gap-2 px-2 py-1"
              >
                <Checkbox
                  size="xl"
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
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

const DateFilters = ({ view }: { view: "mobile" | "desktop" }) => {
  const { filters, handleFiltersChange } = useAgentAnalytics()
  const changedFilters = [filters.startDate, filters.endDate].filter(
    (date) => date !== undefined
  )
  return (
    <AccordionItem
      value="date"
      className={`${view === "mobile" && "animate-pop-up-in"} group`}
      style={{ animationDelay: "0.26s" }}
    >
      <AccordionTrigger asChild>
        <div className="hover:text-foreground hover:bg-accent text-muted-foreground group-data-[state=open]:text-foreground flex cursor-pointer items-center justify-between rounded-md px-2 transition-colors duration-75">
          <div className="flex items-center gap-2">
            <ChevronRightIcon className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-90" />
            <h2 className="text-base font-semibold">Dates</h2>
          </div>
          {changedFilters.length > 0 && (
            <button
              onClick={(e) => {
                e.preventDefault()
                handleFiltersChange({
                  ...filters,
                  startDate: undefined,
                  endDate: undefined,
                })
              }}
              className="text-muted-foreground bg-accent hover:text-foreground hover:bg-border flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-0.5 transition-colors duration-75"
            >
              <XCircleIcon className="h-4 w-4" />
              {changedFilters.length}
            </button>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="bg-card grid grid-cols-1 gap-2 rounded-md border p-3 xl:grid-cols-2">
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
                            date > filters.startDate! &&
                            date < filters.endDate!,
                          startDate: filters.startDate,
                        }
                      : {}),
                  }}
                  modifiersStyles={{
                    endDate: {
                      backgroundColor:
                        "color-mix(in srgb, var(--primary) 40%, transparent)",
                      color: "var(--foreground)",
                      borderTopLeftRadius: filters.startDate
                        ? "0px"
                        : undefined,
                      borderBottomLeftRadius: filters.startDate
                        ? "0px"
                        : undefined,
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
                    ...(filters.startDate
                      ? { startDate: filters.startDate }
                      : {}),
                    ...(filters.startDate && filters.endDate
                      ? {
                          inBetween: (date) =>
                            date > filters.startDate! &&
                            date < filters.endDate!,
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
                      borderBottomRightRadius: filters.endDate
                        ? "0px"
                        : undefined,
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
      </AccordionContent>
    </AccordionItem>
  )
}

function AgentActivitySort({ view }: { view: "mobile" | "desktop" }) {
  const { handleSortChange, sort } = useAgentAnalytics()

  const changeSortingRule = (value: string) => {
    handleSortChange({
      ...sort,
      currentSortingRule: value as "updatedAt" | "createdAt" | "postAt",
    })
  }

  const handleSortDirectionChange = () => {
    handleSortChange({
      ...sort,
      [sort.currentSortingRule]:
        sort[sort.currentSortingRule] === "asc" ? "desc" : "asc",
    })
  }

  const isAscending = sort[sort.currentSortingRule] === "asc"

  return (
    <AccordionItem
      value="sort"
      className={`${view === "mobile" && "animate-pop-up-in"} group`}
      style={{ animationDelay: "0.3s" }}
    >
      <AccordionTrigger asChild>
        <div className="hover:text-foreground hover:bg-accent text-muted-foreground group-data-[state=open]:text-foreground flex cursor-pointer items-center justify-between rounded-md px-2 transition-colors duration-75">
          <div className="flex items-center gap-2">
            <ChevronRightIcon className="h-4 w-4 transition-transform duration-200 group-data-[state=open]:rotate-90" />
            <h2 className="text-base font-semibold">Sort</h2>
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="bg-card grid grid-cols-1 gap-2 rounded-md border p-3 xl:flex xl:items-center">
          <Select
            onValueChange={changeSortingRule}
            value={sort.currentSortingRule}
          >
            <SelectTrigger className="border-border border shadow-sm max-xl:w-full xl:flex-grow">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Created at</SelectItem>
              <SelectItem value="updatedAt">Updated at</SelectItem>
              <SelectItem value="postAt">Scheduled at</SelectItem>
            </SelectContent>
          </Select>
          <Button
            className="relative shrink-0 overflow-hidden max-xl:w-full xl:w-28"
            variant="outline"
            onClick={handleSortDirectionChange}
          >
            <ArrowDownWideNarrowIcon
              className={`${isAscending ? "rotate-x-180" : ""} transition-transform duration-200`}
            />
            <span className="flex flex-col gap-2">
              <span
                className={`${isAscending ? "translate-y-[calc(50%+0.25rem)] opacity-100" : "-translate-y-6 opacity-0"} text-sm font-medium transition-all duration-200`}
              >
                Oldest
              </span>
              <span
                className={`${!isAscending ? "-translate-y-[calc(50%+0.25rem)] opacity-100" : "translate-y-6 opacity-0"} text-sm font-medium transition-all duration-200`}
              >
                Newest
              </span>
            </span>
          </Button>
        </div>
      </AccordionContent>
    </AccordionItem>
  )
}

const ResetFilters = () => {
  const { handleFiltersChange, handleSortChange } = useAgentAnalytics()
  return (
    <Button
      variant="outline"
      onClick={() => {
        handleFiltersChange({
          status: statusFilterOptions,
          startDate: undefined,
          endDate: undefined,
        })
        handleSortChange({
          currentSortingRule: "updatedAt",
          updatedAt: "desc",
          createdAt: "desc",
          postAt: "desc",
        })
      }}
    >
      <FilterXIcon className="h-4 w-4" />
      Clear filters
    </Button>
  )
}
