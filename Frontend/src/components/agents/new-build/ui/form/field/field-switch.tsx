import { cn } from "@/lib/utils"

import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"
import { FormControl, FormMessage, FormItem } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"

type InputFieldProps = {
  id?: string
  label: string
  description?: string
  onChange: (value: boolean) => void
  value: boolean
  direction?: "row" | "column"
  required?: boolean
}

export default function FieldSwitch({
  id,
  label,
  description,
  onChange,
  value,
  direction = "row",
  required = false,
}: InputFieldProps) {
  return (
    <>
      <FormItem
        className={cn(
          "flex gap-2",
          direction === "row" && "flex-row",
          direction === "column" && "flex-col"
        )}
      >
        <FormControl>
          <Switch
            checked={value}
            onCheckedChange={onChange}
            className="mt-1"
            id={id}
          />
        </FormControl>
        <FieldLabel
          label={label}
          description={description}
          className="w-full ml-2"
          direction={direction}
          required={required}
          htmlFor={id}
        />
      </FormItem>
      <FormMessage />
    </>
  )
}
