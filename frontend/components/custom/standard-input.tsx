"use client"

import { cn } from "@/utils/ui/utils"
import React, { useState } from "react"

interface StandardInputProps {
  leftIconElement?: React.ElementType
  rightIconElement?: React.ElementType | React.ReactNode
  className?: string
  onClick?: () => void
}

const StandardInput = ({
  leftIconElement: LeftIconElement,
  rightIconElement: RightIconElement,
  className,
  onClick,
  ...inputProps
}: StandardInputProps & React.ComponentProps<"input">) => {
  const { onBlur, onFocus } = inputProps
  const [isFocused, setIsFocused] = useState(false)
  const { placeholder } = inputProps

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(true)
    onFocus?.(event)
  }

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    setIsFocused(false)
    onBlur?.(event)
  }

  const inputContent = (
    <input
      {...inputProps}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className="flex-1 bg-transparent outline-none"
      placeholder={placeholder}
    />
  )

  const leftIcon = LeftIconElement && !isFocused && (
    <LeftIconElement className="text-muted-less h-4 w-4 flex-shrink-0 stroke-[1.75]" />
  )

  return (
    <div
      className={cn(
        "border-input file:text-foreground placeholder:text-muted-foreground focus-visible:ring-ring flex h-9 w-full flex-row items-center gap-2 rounded-md border bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:ring-1 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className,
      )}
      onClick={onClick}
    >
      {leftIcon}
      {inputContent}
      {typeof RightIconElement === "object" && !isFocused && RightIconElement}
    </div>
  )
}

export default StandardInput
