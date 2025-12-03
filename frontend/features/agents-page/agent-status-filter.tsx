"use client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CheckIcon, FilterIcon } from "lucide-react"

interface AgentStatusFilterProps {
  selectedStatuses: string[]
  onStatusChange: (statuses: string[]) => void
}

const statusOptions = [
  { value: "running", label: "Running" },
  { value: "stopped", label: "Stopped" },
  { value: "completed", label: "Completed" },
  { value: "draft", label: "Drafts" },
]

export default function AgentStatusFilter({
  selectedStatuses,
  onStatusChange,
}: AgentStatusFilterProps) {
  const handleStatusToggle = (status: string) => {
    if (selectedStatuses.includes(status)) {
      onStatusChange(selectedStatuses.filter((s) => s !== status))
    } else {
      onStatusChange([...selectedStatuses, status])
    }
  }

  const getFilterLabel = () => {
    if (selectedStatuses.length === 0) return "All agents"
    if (selectedStatuses.length === 1) {
      const status = statusOptions.find((opt) => opt.value === selectedStatuses[0])
      return status?.label || "All agents"
    }
    return `${selectedStatuses.length} selected`
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="default"
          className="w-full justify-between gap-1.5 px-3 sm:w-auto sm:justify-center"
        >
          <div className="flex items-center gap-1.5">
            <FilterIcon className="h-4 w-4" />
            <span className="truncate">{getFilterLabel()}</span>
          </div>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-[160px] p-1"
      >
        {statusOptions.map((option) => (
          <div
            key={option.value}
            className="hover:bg-accent/80 flex cursor-pointer items-center rounded-md px-2 py-2 text-sm transition-all outline-none select-none active:scale-[0.98]"
            onClick={() => handleStatusToggle(option.value)}
          >
            <div
              className={`mr-2 flex h-4 w-4 items-center justify-center rounded border-2 transition-colors ${
                selectedStatuses.includes(option.value)
                  ? "border-primary bg-primary"
                  : "border-muted-foreground/50"
              }`}
            >
              <CheckIcon
                className={`text-primary-foreground h-3 w-3 ${
                  selectedStatuses.includes(option.value) ? "opacity-100" : "opacity-0"
                }`}
              />
            </div>
            <span>{option.label}</span>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
