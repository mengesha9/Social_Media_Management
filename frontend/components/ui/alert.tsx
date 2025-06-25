import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/utils/ui/utils"

const alertVariants = cva(
  "relative w-full rounded-lg border text-sm [&>svg]:absolute [&>svg]:text-foreground",
  {
    variants: {
      variant: {
        default: "bg-background text-foreground",
        destructive:
          "text-destructive-foreground bg-destructive-background border-destructive-border [&>svg]:text-destructive-foreground",
        success:
          "border-green-500 text-green-700 dark:border-green-500 [&>svg]:text-green-500 bg-green-50 dark:bg-green-900",
        newSubscription:
          "bg-gradient-to-tr from-[#F8F9FC] via-20% to-[#7750CD] border border-[#cdbeed] shadow",
        warning:
          "border-warning-border bg-warning-background text-muted-foreground [&_h5]:text-warning-foreground [&_button]:text-warning [&_button]:hover:text-warning-hover",
      },
      size: {
        default:
          "px-4 py-3 [&>svg]:size-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:left-4 [&>svg]:top-4 [&_button]:mt-2",
        xl: "px-6 py-4 text-lg  [&>svg]:size-6 [&>svg]:left-5 [&>svg]:top-4 [&>svg~*]:pl-9 [&_h5]:mb-2 [&_button]:mt-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, size, ...props }, ref) => (
  <div
    ref={ref}
    role="alert"
    className={cn(alertVariants({ variant, size }), className)}
    {...props}
  />
))
Alert.displayName = "Alert"

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h5
    ref={ref}
    className={cn("mb-1 leading-none font-medium tracking-tight", className)}
    {...props}
  />
))
AlertTitle.displayName = "AlertTitle"

const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("text-sm [&_p]:leading-relaxed", className)}
    {...props}
  />
))
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertTitle, AlertDescription }
