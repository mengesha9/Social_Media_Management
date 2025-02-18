import { FormDescription } from "@/components/ui/form"
import { FormLabel, FormMessage } from "@/components/ui/form"
import { FormItem } from "@/components/ui/form"
import { cn } from "@/lib/utils"
import React from "react"

interface ItemWrapperProps {
  children: React.ReactNode
  direction?: "row" | "column"
  label: string
  labelDescription?: string
  required?: boolean
  name: string
  className?: string
  labelClassName?: string
}

const ItemWrapper = ({
  children,
  direction = "row",
  label,
  labelDescription,
  required,
  name,
  className,
  labelClassName,
}: ItemWrapperProps) => {
  return (
    <FormItem
      className={cn(
        "h-fit",
        className,
        direction === "row" ? "flex flex-row" : "flex flex-col"
      )}
    >
      {label && (
        <div className={cn("pb-1", direction === "row" && "w-[25%] pr-5")}>
          <>
            <FormLabel
              className={cn(
                "text-sm font-medium text-gray-800",
                labelClassName
              )}
              htmlFor={name}
            >
              {label}
              {required && <span>*</span>}
            </FormLabel>
          </>
          {labelDescription && (
            <FormDescription className="text-sm font-normal text-gray-600">
              {labelDescription}
            </FormDescription>
          )}
        </div>
      )}
      <div
        className={cn("flex flex-col gap-2", direction === "row" && "w-[60%]")}
      >
        {children} <FormMessage />
      </div>
    </FormItem>
  )
}

export default ItemWrapper
