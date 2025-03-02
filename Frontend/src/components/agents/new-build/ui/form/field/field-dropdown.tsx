"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"

import { FormControl, FormItem } from "@/components/ui/form"
import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"

type InputFieldProps = {
  label: string
  description?: string
  onChange: (value: string) => void
  value: string
  direction?: "row" | "column"
  options: { label: string; value: string }[]
  required?: boolean
  placeholder?: string
}

export default function FieldDropdown({
  label,
  description,
  onChange,
  value,
  direction = "row",
  options,
  required = false,
  placeholder = "Select an option",
}: InputFieldProps) {
  const [isOpen, setIsOpen] = useState(false)

  const getOptionLabel = (value: string) => {
    return options.find((option) => option.value === value)?.label
  }

  return (
    <FormItem
      className={cn(
        "flex gap-2",
        direction === "row" && "flex-row",
        direction === "column" && "flex-col"
      )}
    >
      <FieldLabel
        label={label}
        description={description}
        direction={direction}
        required={required}
      />
      <FormControl>
        <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="px-3 flex justify-between items-center transition-all duration-300 text-left w-full"
            >
              <span className="text-sm font-normal text-gray-700">
                {getOptionLabel(value) || placeholder}
              </span>
              {isOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            side="bottom"
            className="w-[400px]"
          >
            {options.map((option, index) => (
              <DropdownMenuItem
                key={index}
                onClick={() => onChange(option.value)}
              >
                {option.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </FormControl>
    </FormItem>
  )
}
