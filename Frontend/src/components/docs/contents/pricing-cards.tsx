import React from "react"

type ButtonVariant = "outline" | "solid" | "ghost"

type PricingCardProps = {
  title: string
  price: string
  period?: string
  features: string[]
  isPopular?: boolean
  ctaText?: string
  ctaLink?: string
  buttonVariant?: ButtonVariant
}

type PricingCardsProps = {
  cards: PricingCardProps[]
}

export const PricingCard: React.FC<PricingCardProps> = ({
  title,
  price,
  period = "/month",
  features,
  isPopular = false,
  ctaText = "Get Started",
  ctaLink = "#",
  buttonVariant = "outline",
}) => {
  const buttonStyles = {
    outline:
      "w-full block text-center py-2 px-4 border-2 border-gray-900 text-gray-900 rounded-lg hover:bg-gray-50 transition-colors duration-200",
    solid:
      "w-full block text-center py-2 px-4 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors duration-200",
    ghost:
      "w-full block text-center py-2 px-4 text-gray-900 rounded-lg hover:bg-gray-100 transition-colors duration-200",
  }

  return (
    <div className="card p-6 rounded-xl border border-gray-200 bg-white shadow-sm transition-[box-shadow,border-color] duration-200 hover:shadow-lg hover:border-gray-300 relative">
      {isPopular && (
        <div className="absolute top-0 right-0 bg-gray-900 text-white text-xs font-medium px-3 py-1 rounded-bl-lg rounded-tr-xl">
          POPULAR
        </div>
      )}
      <h3 className="text-xl font-semibold text-gray-900">{title}</h3>
      <p className="text-3xl font-medium mt-2 text-gray-900">
        {price}
        {period && (
          <span className="text-lg font-normal text-gray-500">{period}</span>
        )}
      </p>
      <div className="mt-4 border-t border-gray-100 pt-4">
        <ul className="space-y-3">
          {features.map((feature, index) => (
            <li key={index} className="flex items-start">
              <svg
                className="h-5 w-5 text-gray-700 mr-2 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                ></path>
              </svg>
              <span className="text-gray-600">{feature}</span>
            </li>
          ))}
        </ul>
      </div>
      {ctaText && (
        <div className="mt-6">
          <a href={ctaLink} className={buttonStyles[buttonVariant]}>
            {ctaText}
          </a>
        </div>
      )}
    </div>
  )
}

const PricingCards: React.FC<PricingCardsProps> = ({ cards }) => {
  // Determine grid class based on card count
  let gridClass = "grid-cols-1"
  if (cards.length === 2) {
    gridClass = "grid-cols-1 md:grid-cols-2"
  } else if (cards.length === 3) {
    gridClass = "grid-cols-1 md:grid-cols-3"
  } else if (cards.length >= 4) {
    gridClass = "grid-cols-1 md:grid-cols-2 lg:grid-cols-4"
  }

  return (
    <div className="w-full mt-8 mb-12">
      <div className={`grid ${gridClass} gap-6 my-8`}>
        {cards.map((card, index) => (
          <PricingCard key={index} {...card} />
        ))}
      </div>
    </div>
  )
}

export default PricingCards
