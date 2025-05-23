import React from "react"

const SectionValidation = () => {
  return (
    <div className="flex w-full justify-center overflow-x-hidden py-4 sm:py-6">
      <div className="flex w-full max-w-7xl flex-row items-center justify-evenly px-4 sm:px-6 md:px-8">
        {/* First Section */}
        <div className="flex flex-shrink-0 flex-col items-center text-center">
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            100,000+ Posts
          </span>
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            Analyzed
          </span>
        </div>

        {/* Divider */}
        <div className="h-12 w-[2px] flex-shrink-0 rounded-full bg-gray-300 sm:h-14 sm:w-[3px] md:h-16 lg:h-20 dark:bg-gray-700" />

        {/* Second Section */}
        <div className="flex flex-shrink-0 flex-col items-center text-center">
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            $2.5M in Pipeline
          </span>
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            Value
          </span>
        </div>

        {/* Divider - Only visible on larger screens */}
        <div className="hidden h-12 w-[2px] flex-shrink-0 rounded-full bg-gray-300 sm:block sm:h-14 sm:w-[3px] md:h-16 lg:h-20 dark:bg-gray-700" />

        {/* Third Section - Only visible on larger screens */}
        <div className="hidden flex-shrink-0 flex-col items-center text-center sm:flex">
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            6 to 1,600 followers
          </span>
          <span className="text-sm font-bold whitespace-nowrap sm:text-xl md:text-2xl lg:text-3xl">
            in three weeks
          </span>
        </div>
      </div>
    </div>
  )
}

export default SectionValidation
