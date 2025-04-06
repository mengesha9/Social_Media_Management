import { FormDescription, FormLabel } from "@/components/new-dashboard/ui/form"
import { cn } from "@/lib/utils"

export default function FormItemWrapper({
  children,
  label,
  required = false,
  description,
  note,
  direction = "row",
  order = "default",
}: {
  children: React.ReactNode
  label: string
  description?: string
  required?: boolean
  note?: string
  direction?: "row" | "column"
  order?: "default" | "reverse"
}) {
  return (
    <div
      className={cn(
        "flex gap-6 items-start group",
        direction === "column" && "flex-col gap-2",
        order === "reverse" && "flex-row-reverse"
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-1 w-[26%]",
          direction === "column" && "w-full",
          order === "reverse" && "flex-1"
        )}
      >
        <FormLabel className="text-[13px] font-medium text-gray-950">
          {label}
          {required && <span className="text-gray-700">*</span>}
          {note && (
            <span className="text-gray-500 text-xs font-normal"> ({note})</span>
          )}
        </FormLabel>
        {description && (
          <FormDescription className="text-xs text-gray-500 group-hover:text-gray-600 transition-all duration-200 ease-in-out">
            {description}
          </FormDescription>
        )}
      </div>
      <div className={cn(order === "reverse" ? "w-fit" : "flex-1 w-full")}>
        {children}
      </div>
    </div>
  )
}
