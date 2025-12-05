"use client"

import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { Check } from "lucide-react"
import * as React from "react"

import { cn } from "@/utils/ui/utils"

interface CheckboxProps extends React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> {
  size?: "default" | "lg" | "xl"
}

const Checkbox = React.forwardRef<React.ElementRef<typeof CheckboxPrimitive.Root>, CheckboxProps>(
  ({ className, size = "default", ...props }, ref) => (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn(
        "peer focus-visible:ring-ring data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground shrink-0 rounded-sm border border-gray-300 shadow focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        size === "default" && "h-4 w-4",
        size === "lg" && "h-5 w-5",
        size === "xl" && "h-6 w-6",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator className={cn("flex items-center justify-center text-current")}>
        <Check
          className={cn(
            size === "default" && "h-4 w-4",
            size === "lg" && "h-5 w-5",
            size === "xl" && "h-6 w-6",
          )}
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  ),
)
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
