"use client"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { FilterIcon, CheckIcon } from "lucide-react"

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

export default function AgentStatusFilter({ selectedStatuses, onStatusChange }: AgentStatusFilterProps) {
  const handleStatusToggle = (status: string) => {
    if (selectedStatuses.includes(status)) {
      onStatusChange(selectedStatuses.filter(s => s !== status))
    } else {
      onStatusChange([...selectedStatuses, status])
    }
  }

  const getFilterLabel = () => {
    if (selectedStatuses.length === 0) return "All agents"
    if (selectedStatuses.length === 1) {
      const status = statusOptions.find(opt => opt.value === selectedStatuses[0])
      return status?.label || "All agents"
    }
    return `${selectedStatuses.length} selected`
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="default" className="w-full sm:w-auto gap-1.5 px-3 justify-between sm:justify-center">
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
            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
            onClick={() => handleStatusToggle(option.value)}
          >
            <div className="absolute left-2 flex h-4 w-4 items-center justify-center">
              {selectedStatuses.includes(option.value) && (
                <CheckIcon className="h-3 w-3" />
              )}
            </div>
            <span className="ml-6">{option.label}</span>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}