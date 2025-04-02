"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

const IconInput = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<"input"> & {
    icon?: React.ElementType
    iconPosition?: "left" | "right"
  }
>(({ className, type, icon, iconPosition = "left", ...props }, ref) => {
  const [showPassword, setShowPassword] = React.useState(false)

  return (
    <div
      className={cn(
        "flex flex-row items-center gap-2 h-10 w-64 rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className
      )}
    >
      {icon &&
        iconPosition === "left" &&
        React.createElement(icon, { className: "w-4 h-4 text-gray-500" })}

      <input
        type={type === "password" && showPassword ? "text" : type}
        className="w-full outline-none flex-1"
        ref={ref}
        {...props}
      />
      {icon &&
        iconPosition === "right" &&
        React.createElement(icon, { className: "w-4 h-4 text-gray-500" })}

      {type === "password" && (
        <button
          type="button"
          className="w-4 h-4 text-gray-500"
          onClick={() => setShowPassword(!showPassword)}
        >
          {showPassword ? <EyeIcon /> : <EyeSlashIcon />}
        </button>
      )}
    </div>
  )
})

IconInput.displayName = "IconInput"

export { IconInput, Input }
