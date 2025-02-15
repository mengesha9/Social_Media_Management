import { Control, FieldValues, Path } from "react-hook-form"

import { useRef, useState } from "react"
import { useWatch } from "react-hook-form"
import { cn } from "@/lib/utils"
import { XMarkIcon } from "@heroicons/react/24/outline"

export default function MultipleInput({
  control,
  name,
  required,
  placeholder,
  field,
}: {
  control: Control<FieldValues>
  name: string
  required: boolean
  placeholder: string
  field: FieldValues
}) {
  const values = useWatch({ control, name: name as Path<FieldValues> })

  const divRef = useRef<HTMLDivElement>(null)
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)

  const handleAddItem = (value: string, field: FieldValues) => {
    field.onChange([...field.value, value.trim()])
  }

  const handleRemoveItem = (index: number, field: FieldValues) => {
    field.onChange(field.value.filter((_: string, i: number) => i !== index))
    setFocusedIndex(null)
  }
  const handleKeyPress = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault()
      handleAddItem(event.currentTarget.value, field)
      event.currentTarget.value = ""
    } else if (event.key === "Backspace" && event.currentTarget.value === "") {
      if (focusedIndex !== null) {
        handleRemoveItem(focusedIndex, field)
      } else if (field.value.length > 0) {
        setFocusedIndex(field.value.length - 1)
      }
    } else if (event.key === "ArrowLeft" && event.currentTarget.value === "") {
      if (focusedIndex !== null && focusedIndex > 0) {
        setFocusedIndex(focusedIndex - 1)
      } else if (focusedIndex === null && field.value.length > 0) {
        setFocusedIndex(field.value.length - 1)
      }
    } else if (event.key === "ArrowRight" && event.currentTarget.value === "") {
      if (focusedIndex !== null && focusedIndex < field.value.length - 1) {
        setFocusedIndex(focusedIndex + 1)
      } else if (
        focusedIndex !== null &&
        focusedIndex === field.value.length - 1
      ) {
        setFocusedIndex(null)
      }
    }
  }

  const handleFocus = () => {
    if (divRef.current) {
      divRef.current.classList.add("ring-1", "ring-ring")
    }
  }

  const handleBlur = () => {
    if (divRef.current) {
      divRef.current.classList.remove("ring-1", "ring-ring")
    }
    setFocusedIndex(null)
  }

  const handleInputChange = () => {
    setFocusedIndex(null)
  }

  return (
    <div
      ref={divRef}
      className={cn(
        "flex flex-row gap-1 items-center flex-wrap min-h-10 w-full py-1 px-1 rounded-md border border-input bg-transparent text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
      )}
    >
      {values.map((item: string, index: number) => (
        <div
          key={index}
          className={cn(
            "border border-gray-300 rounded-md flex items-center gap-1 p-[2px] px-2",
            focusedIndex === index && "border-gray-400"
          )}
          onClick={() => setFocusedIndex(index)}
        >
          <span className="text-sm font-medium text-gray-600">{item}</span>
          <XMarkIcon
            className="w-4 h-4 text-gray-500 cursor-pointer"
            onClick={() => handleRemoveItem(index, field)}
          />
        </div>
      ))}
      <input
        id={name as Path<FieldValues>}
        placeholder={placeholder || ""}
        onKeyDown={(event) => handleKeyPress(event)}
        onChange={handleInputChange}
        required={required}
        className={`h-6 outline-none pl-2 flex-1 min-w-1 ${
          field.value.length > 0 ? "pl-1" : "pl-2"
        }`}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </div>
  )
}
