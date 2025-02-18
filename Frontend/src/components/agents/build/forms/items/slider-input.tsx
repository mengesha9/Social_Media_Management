import React from "react"
import { Control, FieldValues, Path } from "react-hook-form"
import ItemWrapper from "./item-wrapper"
import { FormField } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"

interface SliderInputProps<T extends FieldValues> {
  label?: string
  labelDescription?: string
  control: Control<T>
  name: keyof T
  required?: boolean
  displayType?: "row" | "column"
}

const SliderInput = <T extends FieldValues>({
  label,
  labelDescription,
  control,
  name,
  required,
  displayType,
}: SliderInputProps<T>) => {
  return (
    <FormField
      control={control}
      name={name as Path<T>}
      render={({ field }) => (
        <ItemWrapper
          label={label || ""}
          labelDescription={labelDescription || ""}
          required={required}
          direction={displayType}
          name={name as Path<T>}
          className="gap-3"
        >
          <Slider
            value={[field.value.min, field.value.max]}
            twoThumbs
            min={1}
            max={100}
            previewValues
            onValueChange={(values) =>
              field.onChange({ min: values[0], max: values[1] })
            }
          />
        </ItemWrapper>
      )}
    />
  )
}

export default SliderInput
