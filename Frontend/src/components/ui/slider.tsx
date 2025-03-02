"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"

import { cn } from "@/lib/utils"

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
    twoThumbs?: boolean
    previewValues?: boolean
    displayBoundaries?: boolean
  }
>(
  (
    {
      className,
      twoThumbs = false,
      previewValues = false,
      displayBoundaries = false,
      value,
      defaultValue,
      min,
      max,
      ...props
    },
    ref
  ) => {
    // Get current values for preview
    const values = value || defaultValue || (twoThumbs ? [0, 0] : [0])

    return (
      <div className="flex items-center gap-1 w-full">
        {displayBoundaries && (
          <span className="text-xs text-muted-foreground">{min}</span>
        )}
        {/* {previewValues && (
          <div className="text-sm w-8 text-center py-0.5 rounded-md border bg-white">
            {Array.isArray(values) ? values[0] : values}
          </div>
        )} */}
        <SliderPrimitive.Root
          ref={ref}
          className={cn(
            "relative flex w-full touch-none select-none items-center",
            className
          )}
          value={value}
          defaultValue={defaultValue}
          min={min}
          max={max}
          {...props}
        >
          <SliderPrimitive.Track className="relative h-2.5 w-full grow overflow-hidden rounded-full bg-primary/20">
            <SliderPrimitive.Range className="absolute h-full bg-purple-900" />
          </SliderPrimitive.Track>

          <SliderPrimitive.Thumb
            className={`h-6 w-6 relative block rounded-full border border-purple-950 bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50`}
          >
            {previewValues && (
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-sm w-8 text-center py-0.5 rounded-md border bg-white">
                {Array.isArray(values) ? values[0] : values}
              </div>
            )}
          </SliderPrimitive.Thumb>
          {twoThumbs && (
            <SliderPrimitive.Thumb
              className={`h-6 w-6 relative block rounded-full border border-purple-950 bg-background shadow transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50`}
            >
              {previewValues && (
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-sm w-8 text-center py-0.5 rounded-md border bg-white">
                  {Array.isArray(values) ? values[1] : values}
                </div>
              )}
            </SliderPrimitive.Thumb>
          )}
        </SliderPrimitive.Root>
        {/* {previewValues && (
          <div className="text-sm w-8 text-center py-0.5 rounded-md border bg-gray-100 ">
            {Array.isArray(values) ? values[1] : values}
          </div>
        )} */}
        {displayBoundaries && (
          <span className="text-xs text-muted-foreground">{max}</span>
        )}
      </div>
    )
  }
)
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
