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
    hoverPreview?: boolean
    midpointMarker?: boolean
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
      hoverPreview = false,
      midpointMarker = false,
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
            <SliderPrimitive.Range className="bg-primary absolute h-full" />
          </SliderPrimitive.Track>
          {midpointMarker && (
            <div className="bg-primary/40 absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2" />
          )}

          <SliderPrimitive.Thumb
            className={`group bg-background focus-visible:ring-ring border-primary relative block h-6 w-6 rounded-full border shadow transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50`}
          >
            {previewValues && (
              <div
                className={cn(
                  "bg-popover text-popover-foreground absolute -top-8 left-1/2 w-8 -translate-x-1/2 rounded-md border py-0.5 text-center text-sm opacity-0 transition-opacity group-hover:opacity-100",
                  hoverPreview ? "block" : "hidden group-hover:block"
                )}
              >
                {Array.isArray(values) ? values[0] : values}
              </div>
            )}
          </SliderPrimitive.Thumb>
          {twoThumbs && (
            <SliderPrimitive.Thumb
              className={`group bg-background focus-visible:ring-ring border-primary relative block h-6 w-6 rounded-full border shadow transition-colors focus-visible:ring-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50`}
            >
              {previewValues && (
                <div
                  className={cn(
                    "bg-popover text-popover-foreground absolute -top-8 left-1/2 hidden w-8 -translate-x-1/2 rounded-md border py-0.5 text-center text-sm opacity-0 transition-opacity group-hover:block group-hover:opacity-100",
                    hoverPreview ? "block" : "hidden group-hover:block"
                  )}
                >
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
