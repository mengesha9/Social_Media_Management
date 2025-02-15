"use client"

import { useEffect, useRef } from "react"
interface PeriodSelectorProps {
  periods: {
    label: string
    value: string
  }[]
  selectedPeriod: string
  onPeriodChange: (period: string) => void
}

export default function PeriodSelector({
  periods,
  selectedPeriod,
  onPeriodChange,
}: PeriodSelectorProps) {
  const selectedRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!selectedRef.current || !containerRef.current) return

    const targetElement = containerRef.current.querySelector(
      `[data-period="${selectedPeriod}"]`
    ) as HTMLDivElement

    if (!targetElement) return

    selectedRef.current.style.width = `${targetElement.clientWidth + 2}px`
    selectedRef.current.style.height = `${targetElement.clientHeight + 2}px`
    selectedRef.current.style.left = `${targetElement.offsetLeft - 1}px`
  }, [selectedPeriod])

  return (
    <div
      ref={containerRef}
      className="flex items-center rounded-lg border-gray-200 bg-gray-100 border relative overflow-hidden"
    >
      {periods.map((period) => (
        <div
          key={period.value}
          data-period={period.value}
          tabIndex={0}
          onClick={() => onPeriodChange(period.value)}
          className={`text-sm z-20 font-semibold py-2 px-3 transition-colors duration-100 rounded-lg flex-grow text-center ${
            selectedPeriod === period.value
              ? "text-gray-800"
              : "text-gray-500 hover:text-gray-800 hover:bg-gray-200 cursor-pointer"
          }`}
        >
          {period.label}
        </div>
      ))}
      <div
        className="bg-background border border-gray-200 rounded-lg transition-all duration-300 absolute z-10 -top-px"
        ref={selectedRef}
      />
    </div>
  )
}
