"use client"

import React from "react"
import { FormControl, FormField } from "@/components/ui/form"
import { Control, FieldValues, Path } from "react-hook-form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import ItemWrapper from "./item-wrapper"

interface StandardInputProps<T extends FieldValues> {
  label?: string
  labelDescription?: string
  placeholder?: string
  control: Control<T>
  name: keyof T
  type?: "text" | "password" | "email" | "number" | "tel" | "url" | "textarea"
  required?: boolean
  displayType?: "row" | "column"
  className?: string
  labelClassName?: string
}

const StandardInput = <T extends FieldValues>({
  label,
  labelDescription,
  placeholder,
  control,
  name,
  type = "text",
  required = false,
  displayType = "column",
  className,
  labelClassName,
}: StandardInputProps<T>) => {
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
          labelClassName={labelClassName}
        >
          <FormControl>
            {type === "textarea" ? (
              <Textarea
                id={name as Path<T>}
                placeholder={placeholder || ""}
                {...field}
                rows={4}
                required={required}
                className={className}
              />
            ) : (
              <Input
                id={name as Path<T>}
                placeholder={placeholder || ""}
                {...field}
                type={type}
                required={required}
                className={className}
              />
            )}
          </FormControl>
        </ItemWrapper>
      )}
    />
  )
}

export default StandardInput
