import { FormDescription, FormLabel } from "@/components/ui/form"
import { cn } from "@/utils/ui/utils"

export default function FormItemWrapper({
  children,
  label,
  required = false,
  description,
  note,
  direction = "row",
  order = "default",
  align = "default",
}: {
  children: React.ReactNode
  label: string
  description?: string
  required?: boolean
  note?: string
  direction?: "row" | "column"
  order?: "default" | "reverse"
  align?: "default" | "center"
}) {
  return (
    <div
      className={cn(
        "group flex items-start gap-6",
        direction === "column" && "flex-col gap-2",
        order === "reverse" && "flex-row-reverse",
        align === "center" && "items-center"
      )}
    >
      <div
        className={cn(
          "flex w-[26%] flex-col gap-1",
          direction === "column" && "w-full",
          order === "reverse" && "flex-1"
        )}
      >
        <FormLabel className="text-[13px] font-medium text-gray-950 flex flex-row gap-1">
          {label}
          {required && <span className="text-gray-700">*</span>}
          {note && (
            <span className="text-xs font-normal text-gray-500"> ({note})</span>
          )}
        </FormLabel>
        {description && (
          <FormDescription className="text-xs text-gray-500 transition-all duration-200 ease-in-out group-hover:text-gray-600">
            {description}
          </FormDescription>
        )}
      </div>
      <div className={cn(order === "reverse" ? "w-fit" : "w-full flex-1")}>
        {children}
      </div>
    </div>
  )
}
