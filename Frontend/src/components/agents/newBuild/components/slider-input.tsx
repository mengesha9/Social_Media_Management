import React from "react"
import { Control, FieldValues, Path } from "react-hook-form"
import ItemWrapper from "./item-wrapper"
import { FormField } from "@/components/ui/form"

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
  const handleMouseDown = (
    event: React.MouseEvent,
    type: "min" | "max",
    field: FieldValues
  ) => {
    const slider = event.currentTarget.parentElement
    if (!slider) return

    const onMouseMove = (moveEvent: MouseEvent) => {
      const rect = slider.getBoundingClientRect()
      let newValue = ((moveEvent.clientX - rect.left) / rect.width) * 100

      // Ensure newValue is within bounds
      newValue = Math.max(0, Math.min(100, newValue))

      if (type === "min" && newValue < field.value.max - 5) {
        field.onChange({ ...field.value, min: Math.round(newValue) })
      } else if (type === "max" && newValue > field.value.min + 5) {
        field.onChange({ ...field.value, max: Math.round(newValue) })
      }
    }

    const onMouseUp = () => {
      document.removeEventListener("mousemove", onMouseMove)
      document.removeEventListener("mouseup", onMouseUp)
    }

    document.addEventListener("mousemove", onMouseMove)
    document.addEventListener("mouseup", onMouseUp)
  }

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
          <div className="h-fit w-full pt-6">
            {/* Background */}
            <div className="relative w-full h-2 bg-gray-200 rounded-full">
              {/* Min value display */}
              <div
                className="absolute text-sm text-gray-700 border border-gray-200 bg-white px-[10px] py-[3px] rounded-md shadow-sm"
                style={{
                  left: `${field.value.min}%`,
                  transform: "translateX(-50%)",
                  top: "-2.6rem",
                }}
              >
                {field.value.min}
              </div>
              {/* Left handle */}
              <div
                className="cursor-pointer absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-6 w-6 bg-white border-[1.5px] border-purple-950 rounded-full z-10"
                style={{ left: `${field.value.min}%` }}
                onMouseDown={(e) => handleMouseDown(e, "min", field)}
              />
              {/* Selected background */}
              <div
                className="absolute top-1/2 -translate-y-1/2 h-2 bg-purple-900 rounded-full"
                style={{
                  left: `${field.value.min}%`,
                  width: `${field.value.max - field.value.min}%`,
                }}
              />
              {/* Max value display */}
              <div
                className="absolute text-sm text-gray-700 border border-gray-200 bg-white px-[10px] py-[3px] rounded-md shadow-sm"
                style={{
                  left: `${field.value.max}%`,
                  transform: "translateX(-50%)",
                  top: "-2.6rem",
                }}
              >
                {field.value.max}
              </div>
              {/* Right handle */}
              <div
                className="cursor-pointer absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-6 w-6 bg-white border-[1.5px] border-purple-950 rounded-full z-10"
                style={{ left: `${field.value.max}%` }}
                onMouseDown={(e) => handleMouseDown(e, "max", field)}
              />
            </div>
          </div>
        </ItemWrapper>
      )}
    />
  )
}

export default SliderInput
