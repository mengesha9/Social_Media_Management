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

  console.log(sort)
  const isAscending = sort[sort.currentSortingRule] === "asc"

  return (
    <div className="flex items-center gap-2">
      <Select onValueChange={changeSortingRule} value={sort.currentSortingRule}>
        <SelectTrigger className="border-border flex-grow border shadow-sm">
          <SelectValue placeholder="Sort by" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="createdAt">Created at</SelectItem>
          <SelectItem value="updatedAt">Updated at</SelectItem>
          <SelectItem value="postAt">Scheduled at</SelectItem>
        </SelectContent>
      </Select>
      <Button
        className="relative w-28 shrink-0 overflow-hidden"
        variant="outline"
        onClick={handleSortDirectionChange}
      >
        <ArrowDownWideNarrowIcon
          className={`${isAscending ? "rotate-x-180" : ""} -translate-x-7 transition-transform duration-200`}
        />
        <span
          className={`absolute right-6 w-11 text-sm font-medium opacity-0 transition-all duration-200 ${isAscending ? "translate-y-0 opacity-100" : "-translate-y-6 opacity-0"}`}
        >
          Oldest
        </span>
        <span
          className={`absolute right-6 w-11 text-sm font-medium transition-all duration-200 ${isAscending ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100"} pointer-events-none select-none`}
        >
          Newest
        </span>
      </Button>
    </div>
  )
}
