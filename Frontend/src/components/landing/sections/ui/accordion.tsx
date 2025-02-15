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
      className="bg-white flex flex-col gap-3 cursor-pointer border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-all duration-300"
      onClick={toggleAccordion}
    >
      <div className="flex items-center justify-between">
        <p className="text-md font-medium text-gray-950">{header}</p>
        {isOpen ? (
          <ChevronUpIcon className="w-4 h-4 text-gray-600 mr-1 transition-transform duration-300" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 text-gray-600 mr-1 transition-transform duration-300" />
        )}
      </div>
      {isOpen && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-gray-700">{content}</p>
        </div>
      )}
    </div>
  )
}

export default Accordion
