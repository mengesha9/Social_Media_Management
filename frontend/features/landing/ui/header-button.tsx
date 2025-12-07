import { cn } from "@/utils/ui/utils"
import Link from "next/link"
import React from "react"

const HeaderButton = ({
  children,
  variant,
  size,
  icon,
  action = "button",
  href,
  disabled,
  onClick,
  hoverEffect = true,
  shadowEffect = true,
  insetBorder = false,
  className,
  ariaLabel,
}: {
  children: React.ReactNode
  variant: "primary" | "outline"
  size: "xs" | "sm" | "md" | "lg" | "icon"
  action?: "button" | "link"
  href?: string
  icon?: React.ElementType
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void | Promise<void>
  disabled?: boolean
  hoverEffect?: boolean
  shadowEffect?: boolean
  insetBorder?: boolean
  className?: string
  ariaLabel?: string
}) => {
  const variantClasses = {
    primary:
      "bg-gradient-to-r from-primary to-primary text-primary-foreground hover:from-primary-hover hover:to-primary-hover",
    outline:
      "bg-accent-background text-foreground border border-border hover:bg-secondary hover:text-secondary-foreground",
  }

  const shadowClasses = {
    primary:
      "shadow-[0_3px_10px_rgba(0,0,0,0.3),_inset_0_-2px_2px_rgba(0,0,0,0.3),_inset_0_2px_2px_rgba(255,255,255,0.3)] hover:shadow-[0_5px_10px_rgba(0,0,0,0.3),_inset_0_-2px_2px_rgba(0,0,0,0.3),_inset_0_2px_2px_rgba(255,255,255,0.3)] dark:shadow-[0_3px_10px_rgba(0,0,0,0.5),_inset_0_-2px_2px_rgba(0,0,0,0.4),_inset_0_2px_2px_rgba(255,255,255,0.1)] dark:hover:shadow-[0_5px_10px_rgba(0,0,0,0.5),_inset_0_-2px_2px_rgba(0,0,0,0.4),_inset_0_2px_2px_rgba(255,255,255,0.1)]",
    outline:
      "shadow-[0_1px_2px_rgba(0,0,0,0.1)] hover:shadow-[0_3px_5px_rgba(0,0,0,0.1)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.3)] dark:hover:shadow-[0_3px_5px_rgba(0,0,0,0.3)]",
  }

  const hoverClasses = "hover:translate-y-[-1px] hover:translate-x-[0.5px]"

  const sizeClasses = {
    xs: "px-3 py-[6px]",
    sm: "px-3 py-[6px]",
    md: "px-3 py-[6px] sm:px-4 sm:py-2",
    lg: "px-5 py-2",
    icon: "p-2",
  }

  const fontSizeClasses = {
    xs: "text-xs font-medium",
    sm: "text-sm font-medium",
    md: "text-base font-medium",
    lg: "text-2xl font-medium",
    icon: "text-sm font-medium",
  }

  const buttonClasses = cn(
    "flex flex-row gap-2 items-center transition-all duration-300 rounded-md cursor-pointer",
    variantClasses[variant],
    sizeClasses[size],
    shadowEffect && shadowClasses[variant],
    hoverEffect && hoverClasses,
    insetBorder &&
      "border-0 shadow-[inset_0_0_0_1px_currentColor] hover:shadow-[inset_0_0_0_1px_currentColor]",
    className,
  )

  if (action === "link") {
    return (
      <Link
        href={href || "/"}
        className={`${buttonClasses} ${disabled ? "pointer-events-none" : ""}`}
      >
        <span className={fontSizeClasses[size]}>{children}</span>
        {icon && React.createElement(icon, { className: "w-5 h-5 stroke-[1.5]" })}
      </Link>
    )
  }

  return (
    <button
      type="button"
      className={`${buttonClasses} ${disabled ? "pointer-events-none" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel || (typeof children === "string" ? children : undefined)}
    >
      <span className={fontSizeClasses[size]}>{children}</span>
      {icon && React.createElement(icon, { className: "w-5 h-5 stroke-[1.5]" })}
    </button>
  )
}

export default HeaderButton
