"use client"

import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  InfoIcon,
  Loader2,
  X,
} from "lucide-react"
import React, { useState } from "react"
import { toast as sonnerToast } from "sonner"

interface ToastProps {
  id: string | number
  title: string
  variant?: "default" | "destructive" | "success" | "warning"
  description?: string
  hideIcon?: boolean
  icon?: React.ReactNode
  button?: {
    label: string | React.ReactNode
    onClick: (id: string | number) => void | Promise<void>
  }
  duration?: number
}

export const toast = Object.assign(
  (toast: Omit<ToastProps, "id">) => {
    return sonnerToast.custom((id) => <Toast {...toast} id={id} />)
  },
  {
    dismiss: (id: string | number) => sonnerToast.dismiss(id),
  }
)

// for toast variants
const className = {
  static: {
    container:
      "flex w-96 max-w-96 min-w-96 items-center rounded-lg p-4 shadow-lg ring-1 relative break-words",
    title: "font-medium leading-none",
    description: "text-sm leading-none",
    icon: "[&_svg]:w-5 [&_svg]:h-5 flex-shrink-0",
    button:
      "px-3 py-1 hover:bg-accent bg-background rounded transition-colors duration-100 relative text-sm cursor-pointer font-medium border flex-shrink-0 [&_svg]:w-3.5 [&_svg]:h-3.5 disabled:pointer-events-none disabled:opacity-75",
  },
  container: {
    default: "bg-background ring-border",
    destructive: "bg-destructive-background ring-destructive-border",
    success: "bg-success-background ring-success-border",
    warning: "bg-warning-background ring-warning-border",
  },
  title: {
    default: "text-foreground",
    destructive: "text-destructive-foreground",
    success: "text-success-foreground",
    warning: "text-warning-foreground",
    info: "text-foreground",
  },
  description: {
    default: "text-muted-foreground",
    destructive: "text-destructive-foreground/70",
    success: "text-success-foreground/70",
    warning: "text-warning-foreground/70",
  },
  icon: {
    default: "text-foreground",
    destructive: "text-destructive-foreground",
    success: "text-success-foreground",
    warning: "text-warning-foreground",
  },
  button: {
    default: "",
    destructive: "border-destructive-border text-destructive-foreground",
    success: "border-success-border text-success-foreground",
    warning: "border-warning-border text-warning-foreground",
  },
}

function Toast(props: ToastProps) {
  const [isLoading, setIsLoading] = useState(false)
  const {
    title,
    description,
    button,
    id,
    variant = "default",
    hideIcon = false,
    icon,
  } = props

  const handleButtonClick = async () => {
    if (!button) return

    try {
      setIsLoading(true)
      const result = button.onClick(id)
      if (result && typeof result.then === "function") {
        await result
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      className={`${className.static.container} ${className.container[variant as keyof typeof className.container]}`}
    >
      <button
        type="button"
        className="hover:bg-foreground/10 text-foreground/40 hover:text-foreground absolute top-1 right-1 cursor-pointer rounded-md p-1 transition-colors duration-75"
        onClick={() => sonnerToast.dismiss(id)}
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex flex-grow items-start gap-2">
          {!hideIcon && (
            <div
              className={`${className.static.icon} ${className.icon[variant as keyof typeof className.icon]}`}
            >
              {icon !== undefined ? (
                icon
              ) : (
                <>
                  {variant === "default" && <InfoIcon />}
                  {variant === "destructive" && <AlertTriangleIcon />}
                  {variant === "success" && <CheckCircleIcon />}
                  {variant === "warning" && <AlertCircleIcon />}
                </>
              )}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <h4
              className={`${className.static.title} ${className.title[variant as keyof typeof className.title]}`}
            >
              {title}
            </h4>
            {description && (
              <p
                className={`${className.static.description} ${className.description[variant as keyof typeof className.description]}`}
              >
                {description}
              </p>
            )}
          </div>
        </div>
        {button && (
          <button
            className={`${className.static.button} ${className.button[variant as keyof typeof className.button]}`}
            onClick={handleButtonClick}
            disabled={isLoading}
          >
            <span
              className={`flex items-center justify-center gap-2 ${isLoading ? "opacity-0" : "opacity-100"}`}
            >
              {button.label}
            </span>
            <span
              className={`${isLoading ? "opacity-100" : "opacity-0"} absolute inset-0 flex items-center justify-center`}
            >
              <Loader2 className="!h-4 !w-4 animate-spin" />
            </span>
          </button>
        )}
      </div>
    </div>
  )
}

