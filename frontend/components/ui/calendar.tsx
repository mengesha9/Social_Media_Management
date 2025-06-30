"use client"
import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"
import { cn } from "@/utils/ui/utils"
import { buttonVariants } from "@/components/ui/button"
function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      navLayout="after"
      className={cn("flex p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row gap-2",
        month: "flex flex-col gap-4",
        caption: "flex items-center w-full pt-1",
        caption_label: "text-sm font-medium mr-auto",
        nav: "flex items-center gap-1",
        nav_button: cn(
           buttonVariants({ variant: "outline" }),
           "flex size-7 bg-transparent p-0 opacity-50 hover:opacity-100 ml-auto"
         ),
        nav_button_previous: "flex",
        nav_button_next: "flex",
        table: "w-full border-collapse",
        weekdays: "flex w-full",
        weekday:
          "text-muted-foreground flex-1 h-8 font-normal text-[0.8rem] flex items-center justify-center min-w-0",
        week: "flex w-full mt-2",
        day: cn(
          "relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-accent [&:has([aria-selected].day-range-end)]:rounded-r-md",
          props.mode === "range"
            ? "[&:has(>.day-range-end)]:rounded-r-md [&:has(>.day-range-start)]:rounded-l-md first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md"
            : "[&:has([aria-selected])]:rounded-md"
        ),
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "size-8 p-0 font-normal aria-selected:opacity-100"
        ),
        range_start:
          "day-range-start aria-selected:bg-primary aria-selected:text-primary-foreground",
        range_end:
          "day-range-end aria-selected:bg-primary aria-selected:text-primary-foreground",
        selected:
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
        today: "bg-accent text-accent-foreground",
        outside:
          "day-outside text-muted-foreground aria-selected:text-muted-foreground",
        disabled: "text-muted-foreground opacity-50",
        range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: (props) => {
          if (props.orientation === "left") {
            return (
              <ChevronLeft
                className={cn("size-4", props.className)}
                {...props}
              />
            )
          }
          return (
            <ChevronRight
              className={cn("size-4", props.className)}
              {...props}
            />
          )
        },
      }}
      {...props}
    />
  )
}
export { Calendar }