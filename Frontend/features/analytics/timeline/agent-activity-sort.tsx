import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ArrowDownWideNarrowIcon } from "lucide-react"

import React from "react"

export default function AgentActivitySort() {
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
    <div className="grid grid-cols-1 gap-2 xl:flex xl:items-center">
      <Select onValueChange={changeSortingRule} value={sort.currentSortingRule}>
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
  )
}
