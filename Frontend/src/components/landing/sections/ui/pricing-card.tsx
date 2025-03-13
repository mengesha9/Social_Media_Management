"use client"

import React from "react"
import { PricingCardProps } from "../section-pricing"
import Button from "../../ui/button"
import { CheckIcon } from "@heroicons/react/24/outline"
import { useRouter } from "next/navigation"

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
  const router = useRouter()

  const handleClick = () => {
    button.onClick()
    onClick?.()
  }

  return (
    <div
      className={`group rounded-xl flex flex-col h-full shadow-sm border border-white/10 ${
        isPopular
          ? "bg-gradient-to-b from-purple-900/40 via-[#0D1015] to-[#0D1015] border-purple-500/20"
          : "bg-[#0D1015]"
      }`}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6 min-h-[280px]">
        <div className="flex flex-col gap-2 min-h-[100px]">
          <div className="flex flex-row items-center justify-between gap-2 min-h-[40px]">
            <h3 className="text-xl md:text-3xl font-semibold text-white">
              {header.title}
            </h3>
            {isPopular && (
              <span className="px-2 py-1 text-xs font-medium text-purple-200 rounded-lg whitespace-nowrap border border-white/50">
                Most Popular
              </span>
            )}
          </div>
          <p className="text-md font-normal text-[rgb(164,167,174)] line-clamp-2">
            {header.description}
          </p>
        </div>
        <div className="flex flex-col justify-between flex-1">
          <div className="flex flex-row items-end gap-1">
            <div className="flex flex-row items-start gap-1 h-fit lg:h-12">
              {type !== "enterprise" && (
                <span className="text-white font-medium text-2xl">$</span>
              )}
              {type === "enterprise" ? (
                <span className="text-white font-medium text-4xl h-fit lg:h-12 flex items-end">
                  Custom
                </span>
              ) : (
                <span className="text-white font-medium text-5xl h-12">
                  {cost.amount}
                </span>
              )}
            </div>
            {type !== "enterprise" && (
              <span className="text-[rgb(164,167,174)] font-medium text-sm pb-1">
                billed {cost.billed}
              </span>
            )}
          </div>
          <div className="flex flex-row items-start gap-1 mt-2">
            {cost.subAmount && (
              <span className="inline-flex items-center text-base font-medium text-[rgb(164,167,174)]">
                {cost.subAmount}
              </span>
            )}
            {cost.subAmountText && (
              <span className="inline-flex items-start text-base font-medium text-[rgb(164,167,174)] leading-tight">
                {cost.subAmountText}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="group-hover:bg-white/20 h-px w-full bg-white/10" />
      <div className="flex flex-col flex-1 p-5 sm:p-6">
        <div className="flex flex-col flex-1 gap-4">
          <h3 className="text-base font-normal text-white">{featuresHeader}</h3>
          <ul className="flex flex-col gap-4 min-h-[240px]">
            {features.map((feature, index) => (
              <li
                key={index}
                className="flex flex-row items-center gap-2 text-sm text-white"
              >
                {feature.amount ? (
                  <span className="text-[rgb(164,167,174)] font-medium">
                    {feature.amount}
                  </span>
                ) : (
                  <div className="flex flex-row items-center w-4 h-4">
                    <CheckIcon className="w-4 h-4 text-white stroke-2" />
                  </div>
                )}
                <span className="text-[rgb(164,167,174)]">
                  {feature.content}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <Button
          variant="black"
          size="md"
          action="button"
          className="flex flex-row justify-center mt-6 bg-gradient-to-t from-[rgba(137,108,255,0.1)] to-[rgba(243,238,255,0.02)] hover:from-[rgba(137,108,255,0.15)] hover:to-[rgba(243,238,255,0.04)] border-white/20 shadow-[0_2px_8px_rgba(0,0,0,0.2),inset_0_1px_1px_rgba(255,255,255,0.1)] hover:shadow-[0_4px_12px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.15)]"
          onClick={handleClick}
        >
          {button.text}
        </Button>
      </div>
    </div>
  )
}

export default PricingCard
