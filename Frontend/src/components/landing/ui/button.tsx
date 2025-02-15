import React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

const Button = ({
  children,
  variant,
  size,
  icon,
  action = "button",
  href,
  onClick,
  hoverEffect = true,
  shadowEffect = true,
  className,
}: {
  children: React.ReactNode
  variant: "primary" | "outline" | "black"
  size: "xs" | "sm" | "md" | "lg" | "icon"
  action?: "button" | "link" | "submit"
  href?: string
  icon?: React.ElementType
  onClick?: () => void
  hoverEffect?: boolean
  shadowEffect?: boolean
  className?: string
}) => {
  const variantClasses = {
    primary:
      "bg-gradient-to-r from-[#6E43DC] to-[#8051F9] hover:to-[#6E43DC] text-white",
    outline: "bg-white text-gray-900 border border-gray-200",
    black:
      "border border-gray-700 bg-gradient-to-b from-[rgba(243,238,255,0)] to-[rgba(243,238,255,0.04)] text-white",
  }

  const shadowClasses = {
    primary:
      "shadow-[0_3px_10px_rgba(0,0,0,0.3),_inset_0_-2px_2px_rgba(0,0,0,0.3),_inset_0_2px_2px_rgba(255,255,255,0.3)] hover:shadow-[0_5px_10px_rgba(0,0,0,0.3),_inset_0_-2px_2px_rgba(0,0,0,0.3),_inset_0_2px_2px_rgba(255,255,255,0.3)]",
    outline:
      "shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:shadow-[0_3px_5px_rgba(0,0,0,0.3)]",
    black:
      "shadow-[_inset_0_0_12px_rgba(255,255,255,0.08)] hover:from-[rgba(243,238,255,0.08)] hover:to-[rgba(243,238,255,0.04)] shadow-[0_1px_2px_rgba(0,0,0,0.3)] hover:shadow-[0_3px_5px_rgba(0,0,0,0.3)]",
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
    "flex flex-row gap-2 items-center transition-all duration-300 rounded-md",
    variantClasses[variant],
    sizeClasses[size],
    shadowEffect && shadowClasses[variant],
    hoverEffect && hoverClasses,
    className
  )

  if (action === "link") {
    return (
      <Link href={href || "/"} className={buttonClasses}>
        <span className={fontSizeClasses[size]}>{children}</span>
        {icon &&
          React.createElement(icon, { className: "w-5 h-5 stroke-[1.5]" })}
      </Link>
    )
  }

  return (
    <button
      className={buttonClasses}
      onClick={onClick}
      type={action === "submit" ? "submit" : "button"}
    >
      <span className={fontSizeClasses[size]}>{children}</span>
      {icon && React.createElement(icon, { className: "w-5 h-5 stroke-[1.5]" })}
    </button>
  )
}

export default Button
