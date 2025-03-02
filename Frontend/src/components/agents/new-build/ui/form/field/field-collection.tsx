"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline"

import { FormControl, FormItem, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"

type InputFieldProps = {
  label: string
  description?: string
  onChange: (value: string[]) => void
  values: string[]
  direction?: "row" | "column"
  required?: boolean
  placeholder?: string
  buttonMessage?: string
  labelNote?: string
  maxItems?: number
}

export default function FieldCollection({
  label,
  description,
  onChange,
  values = [],
  direction = "row",
  required = false,
  placeholder = "",
  buttonMessage = "Create new item",
  labelNote = "",
  maxItems,
}: InputFieldProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 3

  useEffect(() => {
    if (currentPage > 0 && values.length <= currentPage * itemsPerPage) {
      setCurrentPage(currentPage - 1)
    }
  }, [values, currentPage])

  const handleAdd = () => {
    const newValues = ["", ...values]
    if (maxItems && newValues.length > maxItems) {
      return
    }
    onChange(newValues)
    setCurrentPage(0)
  }

  const handleRemove = (index: number) => {
    const globalIndex = currentPage * itemsPerPage + index
    onChange(values.filter((_, i) => i !== globalIndex))
  }

  const handleUpdate = (index: number, value: string) => {
    const globalIndex = currentPage * itemsPerPage + index
    onChange(values.map((item, i) => (i === globalIndex ? value : item)))
  }

  const handlePreviousPage = () => {
    setCurrentPage((prev) => Math.max(prev - 1, 0))
  }

  const handleNextPage = () => {
    setCurrentPage((prev) =>
      Math.min(prev + 1, Math.floor(values.length / itemsPerPage))
    )
  }

  const paginatedValues = values.slice(
    currentPage * itemsPerPage,
    currentPage * itemsPerPage + itemsPerPage
  )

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
        labelNote={labelNote}
      />
      <div className="flex flex-col gap-2 w-full">
        <FormControl>
          <div className="flex flex-col gap-2 w-full">
            <button
              onClick={handleAdd}
              className="group h-10 flex items-center justify-between px-3 py-1 bg-white border border-dashed border-gray-200 rounded-md w-full hover:border-solid hover:shadow-sm focus-visible:outline-none focus-visible:border-solid focus-visible:border-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
            >
              <span className="text-sm text-gray-500 group-hover:text-gray-700">
                {buttonMessage}
              </span>
              <PlusIcon className="w-4 h-4 text-gray-700" />
            </button>
            <div className="flex flex-col gap-2">
              {paginatedValues.map((value, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={value}
                    onChange={(e) => handleUpdate(index, e.target.value)}
                    placeholder={placeholder}
                  />
                  <Button
                    onClick={() => handleRemove(index)}
                    type="button"
                    variant="outline"
                    size="icon"
                    className="w-10 h-10"
                  >
                    <TrashIcon className="w-4 h-4 text-gray-700" />
                  </Button>
                </div>
              ))}
            </div>
            {values.length > itemsPerPage && (
              <div className="flex items-center justify-end gap-2 w-full">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={handlePreviousPage}
                  disabled={currentPage === 0}
                  type="button"
                >
                  <ChevronLeftIcon className="w-4 h-4 text-gray-700" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={handleNextPage}
                  disabled={(currentPage + 1) * itemsPerPage >= values.length}
                  type="button"
                >
                  <ChevronRightIcon className="w-4 h-4 text-gray-700" />
                </Button>
              </div>
            )}
          </div>
        </FormControl>
        <FormMessage />
      </div>
    </FormItem>
  )
}
