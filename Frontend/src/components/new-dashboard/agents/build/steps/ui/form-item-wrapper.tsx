import { FormDescription, FormLabel } from "@/components/new-dashboard/ui/form"

export default function FormItemWrapper({
  children,
  label,
  required = false,
  description,
  note,
}: {
  children: React.ReactNode
  label: string
  description?: string
  required?: boolean
  note?: string
}) {
  return (
    <div className="flex flex-row gap-6 items-start group">
      <div className="flex flex-col gap-1 w-[26%]">
        <FormLabel className="text-[13px] font-medium text-gray-950">
          {label}
          {required && <span className="text-gray-700">*</span>}
          {note && (
            <span className="text-gray-500 text-xs font-normal">
              {" "}
              ({note})
            </span>
          )}
        </FormLabel>
        {description && (
          <FormDescription className="text-xs text-gray-500 group-hover:text-gray-600 transition-all duration-200 ease-in-out">
            {description}
          </FormDescription>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </div>
  )
}
