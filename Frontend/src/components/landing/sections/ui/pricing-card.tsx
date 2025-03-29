"use client"

import React from "react"
import { PricingCardProps } from "../section-pricing"
import Button from "../../ui/button"
import { ArrowRightIcon, CheckIcon } from "@heroicons/react/24/outline"

const PricingCard = ({
  type,
  header,
  cost,
  button,
  features,
  featuresHeader,
  onClick,
  isPopular,
}: PricingCardProps & { onClick: () => void }) => {
  const handleClick = () => {
    onClick()
  }

  // Dynamic styles based on card type
  const getCardStyles = () => {
    switch (type) {
      case "growth":
        return {
          border: "border-[#9153c5]/30",
          borderHover: "group-hover:border-[#9153c5]",
          shadow: "shadow-[0_8px_24px_rgba(145,83,197,0.15)]",
          bg: "bg-white",
          accentColor: "text-[#9153c5]",
          checkBg: "bg-[#9153c5]/10",
          popularBg: "bg-[#9153c5]",
        }
      case "basic":
      case "enterprise":
      default:
        return {
          border: "border-gray-200",
          borderHover: "group-hover:border-gray-300",
          shadow: "shadow-md",
          bg: "bg-white",
          accentColor: "text-gray-700",
          checkBg: "bg-gray-100",
          popularBg: "bg-gray-800",
        }
    }
  }

  const { border, borderHover, shadow, bg, accentColor, checkBg, popularBg } =
    getCardStyles()

  return (
    <div className="mt-5 relative">
      {/* Popular badge */}
      {isPopular && (
        <div className="absolute -top-3 inset-x-0 flex justify-center z-20">
          <div
            className={`px-6 py-1.5 text-xs font-medium ${popularBg} text-white rounded-full shadow-md`}
          >
            Most Popular
          </div>
        </div>
      )}

      <div
        className={`group relative rounded-xl flex flex-col h-full w-full transition-all duration-300
          ${shadow} border ${border} ${borderHover} ${bg} overflow-hidden`}
      >
        {/* Gradient background for growth card */}
        {type === "growth" && (
          <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#9153c5]/25 to-transparent z-0"></div>
        )}

        {/* Gradient background for basic and enterprise cards */}
        {(type === "basic" || type === "enterprise") && (
          <div className="absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-t from-[#9153c5]/10 to-transparent z-0"></div>
        )}

        {/* Main content */}
        <div className="flex flex-col gap-6 p-6 sm:p-8 relative z-10">
          {/* Header section */}
          <div className="flex flex-col gap-2">
            <h3 className={`text-xl md:text-2xl font-semibold text-gray-900`}>
              {header.title}
            </h3>
            <p className="text-gray-500 text-sm">{header.description}</p>
          </div>

          {/* Pricing section */}
          <div className="flex flex-col pt-2">
            <div className="flex flex-row items-baseline gap-1">
              {type !== "enterprise" ? (
                <>
                  <span className="text-gray-700 font-light text-lg">$</span>
                  <span className="text-gray-900 font-bold text-4xl">
                    {cost.amount}
                  </span>
                  <span className="text-gray-500 text-sm ml-1">
                    {cost.per && <span>/{cost.per}</span>}
                  </span>
                </>
              ) : (
                <span className="text-gray-900 font-bold text-3xl">Custom</span>
              )}
            </div>
            <div className="mt-1 text-gray-500 text-sm">
              {cost.billed && <span>Billed {cost.billed}</span>}
            </div>
            {cost.subAmountText && (
              <p className="mt-2 text-gray-500 text-xs">{cost.subAmountText}</p>
            )}
          </div>

          {/* Divider */}
          <div className="h-px w-full bg-gray-200"></div>

          {/* Feature section */}
          <div className="flex flex-col flex-1">
            <h4 className={`text-sm font-medium mb-4 ${accentColor}`}>
              {featuresHeader}
            </h4>
            <ul className="flex flex-col gap-3 min-h-[240px]">
              {features.map((feature, index) => (
                <li
                  key={index}
                  className="flex flex-row items-start gap-3 text-sm"
                >
                  <div
                    className={`flex-shrink-0 w-5 h-5 rounded-full ${checkBg} flex items-center justify-center mt-0.5`}
                  >
                    <CheckIcon className="w-3 h-3 text-[#9153c5] stroke-2" />
                  </div>
                  <span className="text-gray-700">{feature.content}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Action button */}
          {type === "growth" ? (
            <Button
              variant="primary"
              size="md"
              icon={ArrowRightIcon}
              hoverEffect={true}
              onClick={handleClick}
              className="w-full justify-center"
            >
              {button.text}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="md"
              hoverEffect={true}
              shadowEffect={false}
              onClick={handleClick}
              className="w-full flex items-center justify-center text-black cursor-pointer shadow-sm hover:shadow-md"
            >
              {button.text}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default PricingCard
