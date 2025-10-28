"use client"

import React from "react"
import { UseFormReturn } from "react-hook-form"
import { FormField, FormItem, FormLabel, FormMessage, FormControl } from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import { Separator } from "@/components/ui/separator"

// Lorem ipsum text for preview
const loremArray =
  "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate".split(
    " ",
  )

const loremIpsumUpTo = (minWords: number, maxWords: number) => {
  const totalWordsNeeded = maxWords
  const timesToRepeat = Math.ceil(totalWordsNeeded / loremArray.length)
  const expandedLoremArray = Array.from({ length: timesToRepeat }, () => loremArray).flat()

  const minWordIndex = Math.min(minWords, expandedLoremArray.length)
  const maxWordIndex = Math.min(maxWords, expandedLoremArray.length)

  return (
    <>
      <span className="text-foreground">{expandedLoremArray.slice(0, minWordIndex).join(" ")}</span>
      {minWordIndex < maxWordIndex && (
        <>
          {" "}
          <span className="text-muted-foreground/75">
            {expandedLoremArray.slice(minWordIndex, maxWordIndex).join(" ")}
          </span>
        </>
      )}
    </>
  )
}

interface LengthControlSliderProps {
  form: UseFormReturn<any>
  name: string
  label: string
  min: number
  max: number
  step: number
  type: "post" | "reply"
  description?: string
  disabled?: boolean
}

export function LengthControlSlider({
  form,
  name,
  label,
  min,
  max,
  step,
  type,
  description,
  disabled = false,
}: LengthControlSliderProps) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex flex-col gap-4">
          <div>
            <FormLabel>{label}</FormLabel>
            {description && (
              <p className="text-muted-foreground text-sm mt-1">{description}</p>
            )}
          </div>
          <FormControl>
            <Slider
              min={min}
              max={max}
              step={step}
              minStepsBetweenThumbs={1}
              twoThumbs
              value={field.value ? [field.value[0], field.value[1]] : [min, max]}
              onValueChange={(value) => {
                field.onChange([value[0], value[1]])
              }}
              disabled={disabled}
            />
          </FormControl>
          <FormMessage />
          <div className="flex flex-col rounded-md border p-2 pb-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground text-sm">
                {type === "post" ? "Post" : "Reply"} preview
              </p>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-muted-foreground/75 flex items-center gap-1.5">
                  <div className="bg-muted-foreground/75 h-2 w-2 rounded-full" /> Maximum
                </span>
                <span className="flex items-center gap-1.5">
                  <div className="bg-foreground h-2 w-2 rounded-full" /> Minimum
                </span>
              </div>
            </div>
            <Separator className="my-2" />
            <div className="relative max-h-40 overflow-auto">
              <p className="pointer-events-none break-words whitespace-pre-wrap opacity-0 select-none">
                Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
                incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud
                exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute
                irure dolor in reprehenderit in voluptate
              </p>
              <div className="absolute top-0 right-0 left-0 break-words whitespace-pre-wrap">
                {field.value
                  ? loremIpsumUpTo(field.value[0], field.value[1])
                  : loremIpsumUpTo(min, max)}
              </div>
            </div>
          </div>
        </FormItem>
      )}
    />
  )
}

