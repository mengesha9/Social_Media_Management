"use client"
import StandardInput from "@/components/custom/standard-input"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"

interface AgentsSearchProps {
  onSearchChange: (value: string) => void
  searchValue: string
}

export default function AgentsSearch({ onSearchChange, searchValue }: AgentsSearchProps) {
  return (
    <StandardInput
      placeholder="Search agents"
      className="w-full md:w-64"
      leftIconElement={MagnifyingGlassIcon}
      value={searchValue}
      onChange={(e) => onSearchChange(e.target.value)}
    />
  )
}