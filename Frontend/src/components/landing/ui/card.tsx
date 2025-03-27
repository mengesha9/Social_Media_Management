import React from "react"
import { cn } from "@/lib/utils"

interface CardProps {
  children: React.ReactNode
  className?: string
}

const Card = ({ children, className }: CardProps) => {
  return (
    <div
      className={cn(
        "bg-white border border-gray-100 rounded-lg p-6 pb-8 shadow-[0_1px_10px_rgba(0,0,0,0.1),_inset_0_-2px_3px_rgba(0,0,0,0.2),_inset_0_2px_1px_rgba(255,255,255,0.2)] overflow-hidden",
        className
      )}
    >
      {children}
    </div>
  )
}

export default Card
