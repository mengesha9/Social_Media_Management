"use client"

import React, { useState } from "react"
import { FormControl, FormField } from "@/components/ui/form"
import { Control, FieldValues, Path } from "react-hook-form"
import ItemWrapper from "./item-wrapper"
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline"

interface DropdownInputProps<T extends FieldValues> {
  label?: string
  labelDescription?: string
  placeholder?: string
  control: Control<T>
  name: keyof T
  required?: boolean
  displayType?: "row" | "column"
  options: { key: string; value: string }[]
}

const DropdownInput = <T extends FieldValues>({
  label,
  labelDescription,
  placeholder,
  control,
  name,
  required = false,
  displayType = "column",
  options,
}: DropdownInputProps<T>) => {
  const [open, setOpen] = useState(false)

  const onSelectItem = (
    item: { key: string; value: string },
    field: FieldValues
  ) => {
    setOpen(false)
    field.onChange(item.key)
  }

  const selectedOption = (field: FieldValues) =>
    options.find((option) => option.key === field.value)

  return (
    <FormField
      control={control}
      name={name as Path<T>}
      render={({ field }) => (
        <ItemWrapper
          label={label || ""}
          labelDescription={labelDescription || ""}
          required={required}
          direction={displayType}
          name={name as Path<T>}
        >
          <FormControl>
            <DropdownMenu open={open} onOpenChange={setOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="input">
                  {selectedOption(field)?.value || placeholder}
                  {open && <ChevronUpIcon className="w-4 h-4" />}
                  {!open && <ChevronDownIcon className="w-4 h-4" />}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" sideOffset={10}>
                {options.map((option) => (
                  <DropdownMenuItem
                    key={option.key}
                    onClick={() => onSelectItem(option, field)}
                  >
                    {option.value}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </FormControl>
        </ItemWrapper>
      )}
    />
  )
}

export default DropdownInput
