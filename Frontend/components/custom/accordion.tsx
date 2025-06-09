"use client"

import { ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/24/outline"
import React, { useState } from "react"

const Accordion = ({
  header,
  content,
}: {
  header: string
  content: string
}) => {
  const [isOpen, setIsOpen] = useState(false)

  const toggleAccordion = () => {
    setIsOpen((prev) => !prev)
  }

  return (
    <div
      className="border-border bg-background flex cursor-pointer flex-col gap-3 rounded-lg border p-4 transition-all duration-300 hover:shadow-sm"
      onClick={toggleAccordion}
    >
      <div className="flex items-center justify-between">
        <p className="text-md text-foreground font-medium">{header}</p>
        {isOpen ? (
          <ChevronUpIcon className="text-muted-foreground mr-1 h-4 w-4 transition-transform duration-300" />
        ) : (
          <ChevronDownIcon className="text-muted-foreground mr-1 h-4 w-4 transition-transform duration-300" />
        )}
      </div>
      {isOpen && (
        <div className="flex flex-col gap-2">
          <p className="text-secondary-foreground text-sm">{content}</p>
        </div>
      )}
    </div>
  )
}

export default Accordion
