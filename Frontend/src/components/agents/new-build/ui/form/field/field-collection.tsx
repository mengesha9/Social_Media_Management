"use client"

import { useState } from "react"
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
}

export default function FieldCollection({
  label,
  description,
  onChange,
  values = [],
  direction = "row",
  required = false,
}: InputFieldProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 3

  const handleAdd = () => {
    const newValues = ["New item", ...values]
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
      />
      <div className="flex flex-col gap-2 w-full">
        <FormControl>
          <div className="flex flex-col gap-2 w-full">
            <button
              onClick={handleAdd}
              className="h-10 flex items-center justify-between px-3 py-1 bg-white border border-dashed border-gray-200 rounded-md w-full focus-visible:outline-none focus-visible:border-solid focus-visible:border-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
            >
              <span className="text-sm text-gray-700">Create new item</span>
              <PlusIcon className="w-4 h-4 text-gray-700" />
            </button>
            <div className="flex flex-col gap-2">
              {paginatedValues.map((value, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    value={value}
                    onChange={(e) => handleUpdate(index, e.target.value)}
                  />
                  <button
                    onClick={() => handleRemove(index)}
                    className="flex items-center justify-center w-10 h-10 rounded-md border border-gray-200"
                    type="button"
                  >
                    <TrashIcon className="w-4 h-4 text-gray-700" />
                  </button>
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
