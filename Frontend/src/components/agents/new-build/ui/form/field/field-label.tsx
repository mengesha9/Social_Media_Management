import { cn } from "@/lib/utils"

import { FormDescription, FormLabel } from "@/components/ui/form"

type FieldLabelProps = {
  label: string
  description?: string
  className?: string
  direction?: "row" | "column"
  required?: boolean
  htmlFor?: string
  labelNote?: string
  size?: "small" | "medium"
}

export default function FieldLabel({
  label,
  description,
  className,
  direction = "row",
  required = false,
  htmlFor,
  labelNote,
  size = "medium",
}: FieldLabelProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1",
        direction === "row" ? "w-1/4" : "w-full",
        className
      )}
    >
      <FormLabel
        className={cn(
          "flex flex-row items-center gap-1 text-sm font-medium text-gray-950",
          size === "small" && "text-xs"
        )}
        htmlFor={htmlFor}
      >
        <div className="flex flex-row items-center">
          {label}
          {required && <span className="text-gray-700 pl-[2px]">*</span>}
        </div>
        {labelNote && (
          <div className="h-5">
            <span className="text-xs font-light text-gray-600">
              {labelNote}
            </span>
          </div>
        )}
      </FormLabel>
      {description && (
        <FormDescription className="text-xs text-gray-700">
          {description}
        </FormDescription>
      )}
    </div>
  )
}
