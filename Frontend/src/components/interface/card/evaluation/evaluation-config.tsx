import React from "react"
import { z } from "zod"
import { Control, FieldValues } from "react-hook-form"

import { cn } from "@/lib/utils"

import {
  defaultMetaData,
  evaluationArraySchema,
} from "@/features/agents/components/evaluation/dialog-evaluation"

import { FormField, FormLabel, FormControl } from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"

const EvaluationConfig = ({
  index,
  control,
}: {
  index: number
  control: Control<z.infer<typeof evaluationArraySchema>>
}) => {
  const onChangeMetaData = (
    field: FieldValues,
    isSelected: boolean,
    item: string
  ) => {
    if (isSelected) {
      field.onChange(
        field.value.filter((currentItem: string) => currentItem !== item)
      )
    } else {
      field.onChange([...field.value, item])
    }
  }

  return (
    <>
      <FormField
        control={control}
        name={`posts.${index}.metaData`}
        render={({ field }) => (
          <div className="flex flex-col gap-1">
            <FormLabel className="text-xs text-gray-700">
              What could be improved?
            </FormLabel>
            <div className="flex flex-row flex-wrap gap-1">
              {defaultMetaData.map((item) => {
                const isSelected = field.value.includes(item)

                return (
                  <button
                    key={item}
                    type="button"
                    className={cn(
                      "flex items-center border rounded-md px-2 py-1 text-xs text-gray-700",
                      isSelected && "bg-gray-100"
                    )}
                    onClick={() => onChangeMetaData(field, isSelected, item)}
                  >
                    <p>{item}</p>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      />
      <FormField
        control={control}
        name={`posts.${index}.evaluationPrompt`}
        render={({ field }) => (
          <div className="flex flex-col gap-2">
            <FormLabel className="text-xs text-gray-700">
              What specific changes would you like?
            </FormLabel>
            <FormControl>
              <Textarea
                rows={4}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
              />
            </FormControl>
          </div>
        )}
      />
    </>
  )
}

export default EvaluationConfig
