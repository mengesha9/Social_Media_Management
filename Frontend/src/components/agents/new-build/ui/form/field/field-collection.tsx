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
  validateInput?: (value: string) => { valid: boolean; error?: string }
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
  validateInput,
}: InputFieldProps) {
  const [currentPage, setCurrentPage] = useState(0)
  const itemsPerPage = 3
  const [validationErrors, setValidationErrors] = useState<
    Record<number, string>
  >({})

  useEffect(() => {
    if (currentPage > 0 && values.length <= currentPage * itemsPerPage) {
      setCurrentPage(Math.max(0, currentPage - 1))
    }
  }, [values, currentPage])

  const handleAdd = () => {
    if (maxItems && values.length >= maxItems) return
    onChange(["", ...values])
    setCurrentPage(0)
  }

  const handleRemove = (index: number) => {
    const globalIndex = currentPage * itemsPerPage + index
    const newErrors = { ...validationErrors }
    delete newErrors[globalIndex]
    setValidationErrors(newErrors)

    onChange(values.filter((_, i) => i !== globalIndex))
  }

  const handleUpdate = (index: number, value: string) => {
    const globalIndex = currentPage * itemsPerPage + index

    if (validateInput) {
      const result = validateInput(value)
      const newErrors = { ...validationErrors }

      if (!result.valid) {
        newErrors[globalIndex] = result.error || "Invalid input"
      } else {
        delete newErrors[globalIndex]
      }

      setValidationErrors(newErrors)
    }

    onChange(values.map((item, i) => (i === globalIndex ? value : item)))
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
              disabled={maxItems !== undefined && values.length >= maxItems}
            >
              <span className="text-sm text-gray-500 group-hover:text-gray-700">
                {buttonMessage}
              </span>
              <PlusIcon className="w-4 h-4 text-gray-700" />
            </button>
            <div className="flex flex-col gap-2">
              {paginatedValues.map((value, index) => {
                const globalIndex = currentPage * itemsPerPage + index
                const error = validationErrors[globalIndex]

                return (
                  <div key={index} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Input
                        value={value}
                        onChange={(e) => handleUpdate(index, e.target.value)}
                        placeholder={placeholder}
                        className={error ? "border-red-500" : ""}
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
                    {error && (
                      <p className="text-xs text-red-500 px-1">{error}</p>
                    )}
                  </div>
                )
              })}
            </div>
            {values.length > itemsPerPage && (
              <div className="flex items-center justify-end gap-2 w-full">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                  disabled={currentPage === 0}
                  type="button"
                >
                  <ChevronLeftIcon className="w-4 h-4 text-gray-700" />
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() =>
                    setCurrentPage(
                      Math.min(
                        Math.floor((values.length - 1) / itemsPerPage),
                        currentPage + 1
                      )
                    )
                  }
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
