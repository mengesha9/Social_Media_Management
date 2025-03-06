import React from "react"
import Header from "@/components/landing/ui/header"
import {
  ArrowUpRightIcon,
  PresentationChartBarIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline"

const content: {
  key: string
  icon: React.ElementType
  label: string
  note: string
  value: string
  href?: string
}[] = [
  {
    key: "founders",
    icon: PresentationChartBarIcon,
    label: "Chat With Founders",
    note: "Speak with our founding team",
    value: "founders@heysquib.com",
    href: "mailto:founders@heysquib.com",
  },
  {
    key: "demo",
    icon: PhoneIcon,
    label: "Book a Call",
    note: "Let's talk shop",
    value: "Book Now",
    href: "https://calendar.app.google/HRfTcGLrfStGBAUL8",
  },
]

const SectionContact = () => {
  return (
    <div className="flex flex-col gap-8 sm:gap-12">
      <div className="flex flex-col pt-16 sm:pt-48 px-4">
        <Header
          title="Contact Squib"
          subtitle="Have questions? We'd love to hear from you. Send us a message and we'll respond wickedly fast."
          defaultView
        />
      </div>
      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-screen-md mx-auto px-4">
        {content.map((item, index) => (
          <div
            className="bg-white flex flex-col gap-8 flex-1 border border-gray-200 rounded-lg p-4"
            key={index}
          >
            <div className="flex flex-row justify-center items-center w-fit p-2 border border-gray-200 rounded-md">
              {React.createElement(item.icon, { className: "w-5 h-5" })}
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <p className="text-md font-semibold text-gray-950">
                  {item.label}
                </p>
                <p className="text-sm text-gray-500">{item.note}</p>
              </div>
              <div
                className="cursor-pointer flex flex-row gap-2 items-center h-5 group"
                onClick={() =>
                  item.href ? window.open(item.href, "_blank") : null
                }
              >
                <div className="flex flex-row items-center justify-center w-fit p-1 border border-gray-200 rounded-md group-hover:bg-gray-50 transition-all duration-300">
                  <ArrowUpRightIcon className="w-2 h-2" />
                </div>
                <p className="text-sm text-gray-500 pb-[1px] group-hover:text-gray-950 transition-all duration-300">
                  {item.value}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SectionContact
