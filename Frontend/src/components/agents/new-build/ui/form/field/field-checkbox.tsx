import { cn } from "@/lib/utils"

import { FormControl, FormLabel, FormMessage } from "@/components/ui/form"
import { FormItem } from "@/components/ui/form"
import { Checkbox } from "@/components/ui/checkbox"

type InputFieldProps = {
  id?: string
  content: React.ReactNode
  onChange: (value: boolean) => void
  value: boolean
  direction?: "row" | "column"
}

export default function FieldCheckbox({
  id,
  content,
  onChange,
  value,
  direction = "row",
}: InputFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <FormItem
        className={cn(
          "flex items-start gap-2",
          direction === "row" && "flex-row",
          direction === "column" && "flex-col"
        )}
      >
        <FormControl>
          <div className="flex items-center h-6">
            <Checkbox
              checked={value}
              onCheckedChange={onChange}
              className="w-4 h-4"
              id={id}
            />
          </div>
        </FormControl>
        <FormLabel
          htmlFor={id}
          className="w-fit ml-1 flex items-center h-6 text-sm font-normal text-gray-900"
        >
          {content}
        </FormLabel>
      </FormItem>
      <FormMessage />
    </div>
  )
}
