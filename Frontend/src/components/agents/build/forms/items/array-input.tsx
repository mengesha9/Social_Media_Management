"use client"

import React, { useRef, useState } from "react"
import { FormControl, FormField } from "@/components/ui/form"
import { Control, FieldValues, Path, useWatch } from "react-hook-form"
import { cn } from "@/lib/utils"
import { XMarkIcon } from "@heroicons/react/24/outline"
import ItemWrapper from "./item-wrapper"
import MultipleInput from "@/components/ui/multiple-input"

interface StandardInputProps<T extends FieldValues> {
  label?: string
  labelDescription?: string
  placeholder?: string
  control: Control<T>
  name: keyof T
  required?: boolean
  displayType?: "row" | "column"
}

const ArrayInput = <T extends FieldValues>({
  label,
  labelDescription,
  placeholder,
  control,
  name,
  required = false,
  displayType = "column",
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
        >
          <FormControl>
            <MultipleInput
              control={control as Control<FieldValues>}
              name={name as Path<T>}
              required={required}
              placeholder={placeholder || ""}
              field={field}
            />
          </FormControl>
        </ItemWrapper>
      )}
    />
  )
}

export default ArrayInput
