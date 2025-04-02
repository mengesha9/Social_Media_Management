"use client"

import React from "react"
import { PricingCardProps } from "../section-pricing"
import HeaderButton from "./header-button"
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
          border: "border-primary/30",
          borderHover: "group-hover:border-primary",
          shadow: "shadow-[0_8px_24px_rgba(145,83,197,0.15)]",
          bg: "bg-background",
          accentColor: "text-primary",
          checkBg: "bg-primary/10",
          popularBg: "bg-primary",
        }
      case "basic":
      case "enterprise":
      default:
        return {
          border: "border-border",
          borderHover: "group-hover:border-border-hover",
          shadow: "shadow-md",
          bg: "bg-white",
          accentColor: "text-foreground-secondary",
          checkBg: "bg-border",
          popularBg: "bg-foreground-secondary",
        }
    }
  }

  const { border, borderHover, shadow, bg, accentColor, checkBg, popularBg } =
    getCardStyles()

  return (
    <div className="relative mt-5">
      {/* Popular badge */}
      {isPopular && (
        <div className="absolute inset-x-0 -top-3 z-20 flex justify-center">
          <div
            className={`px-6 py-1.5 text-xs font-medium ${popularBg} text-background rounded-full shadow-md`}
          >
            Most Popular
          </div>
        </div>
      )}

      <div
        className={`group relative flex h-full w-full flex-col rounded-xl transition-all duration-300 ${shadow} border ${border} ${borderHover} ${bg} overflow-hidden`}
      >
        {/* Gradient background for growth card */}
        {type === "growth" && (
          <div className="from-primary/25 absolute inset-x-0 bottom-0 z-0 h-[30%] bg-gradient-to-t to-transparent"></div>
        )}

        {/* Gradient background for basic and enterprise cards */}
        {(type === "basic" || type === "enterprise") && (
          <div className="from-primary/10 absolute inset-x-0 bottom-0 z-0 h-[20%] bg-gradient-to-t to-transparent"></div>
        )}

        {/* Main content */}
        <div className="relative z-10 flex flex-col gap-6 p-6 sm:p-8">
          {/* Header section */}
          <div className="flex flex-col gap-2">
            <h3 className={`text-foreground text-xl font-semibold md:text-2xl`}>
              {header.title}
            </h3>
            <p className="text-sm text-gray-500">{header.description}</p>
          </div>

          {/* Pricing section */}
          <div className="flex flex-col pt-2">
            <div className="flex flex-row items-baseline gap-1">
              {type !== "enterprise" ? (
                <>
                  <span className="text-foreground-secondary text-lg font-light">
                    $
                  </span>
                  <span className="text-foreground text-4xl font-bold">
                    {cost.amount}
                  </span>
                  <span className="text-muted-foreground ml-1 text-sm">
                    {cost.per && <span>/{cost.per}</span>}
                  </span>
                </>
              ) : (
                <span className="text-foreground text-3xl font-bold">
                  Custom
                </span>
              )}
            </div>
            <div className="text-muted-foreground mt-1 text-sm">
              {cost.billed && <span>Billed {cost.billed}</span>}
            </div>
            {cost.subAmountText && (
              <p className="text-muted-foreground mt-2 text-xs">
                {cost.subAmountText}
              </p>
            )}
          </div>

          {/* Divider */}
          <div className="bg-border h-px w-full"></div>

          {/* Feature section */}
          <div className="flex flex-1 flex-col">
            <h4 className={`mb-4 text-sm font-medium ${accentColor}`}>
              {featuresHeader}
            </h4>
            <ul className="flex min-h-[240px] flex-col gap-3">
              {features.map((feature, index) => (
                <li
                  key={index}
                  className="flex flex-row items-start gap-3 text-sm"
                >
                  <div
                    className={`h-5 w-5 flex-shrink-0 rounded-full ${checkBg} mt-0.5 flex items-center justify-center`}
                  >
                    <CheckIcon className="text-primary h-3 w-3 stroke-2" />
                  </div>
                  <span className="text-muted-foreground">
                    {feature.content}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Action button */}
          {type === "growth" ? (
            <HeaderButton
              variant="primary"
              size="md"
              icon={ArrowRightIcon}
              hoverEffect={true}
              onClick={handleClick}
              className="w-full justify-center"
            >
              {button.text}
            </HeaderButton>
          ) : (
            <HeaderButton
              variant="outline"
              size="md"
              hoverEffect={true}
              shadowEffect={false}
              onClick={handleClick}
              className="text-foreground flex w-full cursor-pointer items-center justify-center shadow-sm hover:shadow-md"
            >
              {button.text}
            </HeaderButton>
          )}
        </div>
      </div>
    </div>
  )
}

export default PricingCard
