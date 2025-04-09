"use client"

import { cn } from "@/utils/ui/utils"
import * as SliderPrimitive from "@radix-ui/react-slider"
import * as React from "react"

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
      <div className="flex w-full items-center gap-1">
        {displayBoundaries && (
          <span className="text-muted-foreground text-xs">{min}</span>
        )}
        {/* {previewValues && (
          <div className="text-sm w-8 text-center py-0.5 rounded-md border bg-white">
            {Array.isArray(values) ? values[0] : values}
          </div>
        )} */}
        <SliderPrimitive.Root
          ref={ref}
          className={cn(
            "relative flex w-full touch-none items-center select-none",
            className
          )}
          value={value}
          defaultValue={defaultValue}
          min={min}
          max={max}
          {...props}
        >
          <SliderPrimitive.Track className="bg-primary/20 relative h-2.5 w-full grow overflow-hidden rounded-full">
            <SliderPrimitive.Range className="absolute h-full bg-purple-900" />
          </SliderPrimitive.Track>

          <SliderPrimitive.Thumb
            className={`bg-background focus-visible:ring-ring relative block h-6 w-6 rounded-full border border-purple-950 shadow transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50`}
          >
            {previewValues && (
              <div className="absolute -top-8 left-1/2 w-8 -translate-x-1/2 rounded-md border bg-white py-0.5 text-center text-sm">
                {Array.isArray(values) ? values[0] : values}
              </div>
            )}
          </SliderPrimitive.Thumb>
          {twoThumbs && (
            <SliderPrimitive.Thumb
              className={`bg-background focus-visible:ring-ring relative block h-6 w-6 rounded-full border border-purple-950 shadow transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50`}
            >
              {previewValues && (
                <div className="absolute -top-8 left-1/2 w-8 -translate-x-1/2 rounded-md border bg-white py-0.5 text-center text-sm">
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
          <span className="text-muted-foreground text-xs">{max}</span>
        )}
      </div>
    )
  }
)
Slider.displayName = SliderPrimitive.Root.displayName

export { Slider }
