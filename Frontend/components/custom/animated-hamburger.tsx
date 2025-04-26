import React from "react"

export default function AnimatedHamburger({
  isOpen,
  className,
}: {
  isOpen: boolean
  className: string
}) {
  return (
    <div>
      <svg viewBox="0 0 24 24" className={className}>
        <path
          className={`transition-all ${isOpen ? "duration-400" : "duration-250"}`}
          d={`${isOpen ? "M2 2L22 22" : "M2 5L22 5"}`}
          strokeWidth="2"
          strokeLinecap="round"
          stroke="currentColor"
        />
        <path
          className={`transition-all ${isOpen ? "opacity-0 duration-400" : "opacity-100 duration-250"}`}
          d={`${isOpen ? "M2 12L2 12" : "M2 12L22 12"}`}
          strokeWidth="2"
          strokeLinecap="round"
          stroke="currentColor"
        />
        <path
          className={`transition-all ${isOpen ? "duration-400" : "duration-250"}`}
          d={`${isOpen ? "M2 22L22 2" : "M2 19L22 19"}`}
          strokeWidth="2"
          strokeLinecap="round"
          stroke="currentColor"
        />
      </svg>
    </div>
  )
}
