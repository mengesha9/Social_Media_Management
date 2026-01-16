import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import * as React from "react"

import HoverArrow from "@/components/custom/hover-arrow"
import { cn } from "@/utils/ui/utils"
import { Loader2 } from "lucide-react"

const buttonVariants = cva(
  "relative inline-flex items-center cursor-pointer justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 overflow-hidden",
  {
    variants: {
      variant: {
        primary:
          "bg-primary-button-bg text-primary-foreground shadow border border-primary-border-hover hover:bg-primary-button-bg/80 hover:border-primary-border-hover transition-colors duration-75",
        "primary-dark":
          "bg-primary-button-bg-dark text-primary-foreground shadow border border-primary-border-hover hover:bg-primary-button-bg-dark/80 hover:border-primary-border-hover transition-colors duration-75",
        destructive:
          "bg-destructive-background text-destructive-foreground shadow-sm border border-destructive-border",
        "destructive-outline":
          "border border-destructive text-destructive bg-background hover:bg-destructive-background/50 shadow-sm",
        outline:
          "border bg-background dark:bg-background-secondary shadow-xs dark:hover:bg-accent hover:bg-accent hover:border-border-hover transition-colors duration-75",
        "outline-primary":
          "border border-primary bg-primary/10 text-primary hover:bg-primary/20 shadow-sm",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        input:
          "flex justify-between font-normal h-10 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        "icon-sm": "h-8 w-8",
        "icon-xs": "h-6 w-6",
        "icon-input": "h-10 w-10",
        override: "h-auto w-auto",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
  hoverArrow?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, hoverArrow = false, ...props },
    ref,
  ) => {
    // When asChild is true, Slot expects exactly one child element
    // We can't add loading/hoverArrow elements, so pass children directly
    if (asChild) {
      return (
        <Slot
          className={cn(
            "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
            buttonVariants({ variant, size, className }),
          )}
          ref={ref}
          {...props}
        >
          {props.children}
        </Slot>
      )
    }

    return (
      <button
        className={cn(
          !hoverArrow && "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
          buttonVariants({ variant, size, className }),
          hoverArrow && "group/arrow pr-3",
        )}
        ref={ref}
        disabled={loading || props.disabled}
        {...props}
      >
        {loading && (
          <Loader2 className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-spin" />
        )}
        {loading ? <span className="opacity-0">{props.children}</span> : props.children}
        {!loading && hoverArrow && <HoverArrow overrideGroupName />}
      </button>
    )
  },
)
Button.displayName = "Button"

export { Button, buttonVariants }
