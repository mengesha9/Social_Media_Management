import { cn } from "@/lib/utils"

import FieldLabel from "@/components/agents/new-build/ui/form/field/field-label"
import { FormControl, FormItem } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"

type InputFieldProps = {
  label: string
  description?: string
  onChange: (value: { min: number; max: number }) => void
  value: { min: number; max: number }
  direction?: "row" | "column"
  required?: boolean
}

export default function FieldSlider({
  label,
  description,
  onChange,
  value,
  direction = "row",
  required = false,
}: InputFieldProps) {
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
      <FormControl>
        <Slider
          value={[value.min, value.max]}
          twoThumbs
          min={1}
          max={100}
          previewValues
          onValueChange={(values) =>
            onChange({ min: values[0], max: values[1] })
          }
        />
      </FormControl>
    </FormItem>
  )
}
