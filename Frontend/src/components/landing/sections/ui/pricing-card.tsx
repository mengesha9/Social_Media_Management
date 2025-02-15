"use client"

import React from "react"
import { PricingCardProps } from "../section-pricing"
import Button from "../../ui/button"
import { CheckIcon } from "@heroicons/react/24/outline"
import { NumberTicker } from "@/components/magicui/number-ticker"

const PricingCard = ({
  type,
  header,
  cost,
  button,
  features,
  onClick,
}: PricingCardProps & { onClick: () => void }) => {
  return (
    <div className="group flex flex-col bg-[#241C3F]/90 hover:bg-[#1F173B] rounded-md p-2 flex-1 hover:shadow-lg hover:shadow-white/10 hover:scale-[1.02] transition-all duration-300">
      <div className="bg-[#1F173B]/90 rounded-md p-2 pb-8">
        <div className="flex flex-col gap-4 p-2">
          <div className="flex flex-col gap-1">
            <h3 className="text-2xl text-white font-medium">{header.title}</h3>
            <p className="text-sm text-[#B9B8BF]">{header.description}</p>
          </div>
          <div className="flex flex-row items-end gap-1">
            <div className="flex flex-row items-start gap-1 h-fit lg:h-12">
              {type !== "enterprise" && (
                <span className="text-white font-medium text-2xl">$</span>
              )}
              {type === "enterprise" ? (
                <span className="text-white font-medium text-4xl h-fit lg:h-12 flex items-end">
                  Request a quote
                </span>
              ) : (
                <NumberTicker
                  value={cost.amount ?? 0}
                  className="text-white font-medium text-5xl h-12"
                />
              )}
            </div>
            {type !== "enterprise" && (
              <span className="text-white font-medium text-sm pb-1">
                /billed {cost.billed}
              </span>
            )}
          </div>
          <Button
            variant="primary"
            size="md"
            action="button"
            className="flex flex-row justify-center mt-6"
            onClick={onClick}
          >
            {button.text}
          </Button>
        </div>
      </div>
      <div className="-mt-2 flex flex-col gap-4 p-4 bg-white rounded-md pb-6">
        <h3 className="text-lg font-medium">Features</h3>
        <ul className="flex flex-col gap-4">
          {features.map((feature, index) => (
            <li
              key={index}
              className="flex flex-row justify-between text-sm text-gray-900"
            >
              <span className="text-gray-900">{feature.content}</span>
              {feature.amount ? (
                <div className="flex flex-row justify-end w-4 h-4">
                  <span className="text-gray-900 font-medium">
                    {feature.amount}
                  </span>
                </div>
              ) : (
                <div className="flex flex-row items-center w-4 h-4">
                  <CheckIcon className="w-4 h-4 text-gray-900 stroke-2" />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default PricingCard
