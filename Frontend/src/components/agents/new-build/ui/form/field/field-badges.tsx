import { cn } from "@/lib/utils"

import { FormControl, FormMessage } from "@/components/ui/form"
import { FormItem } from "@/components/ui/form"
import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"

type InputFieldProps = {
  label: string
  description?: string
  onAdd: (value: string) => void
  onRemove: (value: string) => void
  values: string[]
  options: string[]
  direction?: "row" | "column"
  required?: boolean
}

export default function FieldBadges({
  label,
  description,
  onAdd,
  onRemove,
  values,
  options,
  direction = "row",
  required = false,
}: InputFieldProps) {
  const handleClick = (value: string) => {
    if (values.includes(value)) {
      onRemove(value)
    } else {
      onAdd(value)
    }
  }

  return (
    <FormItem
      className={cn(
        "flex",
        direction === "row" && "flex-row gap-2",
        direction === "column" && "flex-col gap-3"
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
          <div className="flex flex-wrap gap-2">
            {options.map((option, index) => {
              const isSelected = values.includes(option)

              return (
                <button
                  key={index}
                  type="button"
                  className={cn(
                    "flex flex-row items-center bg-white border border-gray-200 px-2 py-1 rounded-md cursor-pointer hover:bg-gray-50 focus:outline-none focus:ring-1 focus:ring-gray-700",
                    isSelected && "bg-gray-100 border-gray-300 shadow-sm"
                  )}
                  onClick={() => handleClick(option)}
                >
                  <span className="text-xs font-medium">{option}</span>
                </button>
              )
            })}
          </div>
        </FormControl>
        <FormMessage />
      </div>
    </FormItem>
  )
}
