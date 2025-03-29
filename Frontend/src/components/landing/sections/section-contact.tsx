import React, { useState, useEffect } from "react"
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
    label: "Chat with Founders",
    note: "Speak with our founding team",
    value: "founders@heysquib.com",
  },
  {
    key: "demo",
    icon: PhoneIcon,
    label: "Book a Call",
    note: "Let's talk shop",
    value: "Book now",
    href: "https://cal.com/team/squib/demo",
  },
  // {
  //   key: "support",
  //   icon: ChatBubbleLeftRightIcon,
  //   label: "Chat to Support",
  //   note: "We're here to help",
  //   value: "support@heysquib.com",
  // },
]

const SectionContact = () => {
  const [copied, setCopied] = useState({
    founders: false,
    demo: false,
  })

  const copyToClipboard = async (value: string, key: string) => {
    if (!navigator.clipboard) {
      const textArea = document.createElement("textarea")
      textArea.value = value
      document.body.appendChild(textArea)
      textArea.select()
      try {
        document.execCommand("copy")
        setCopied({ ...copied, [key]: true })
      } catch (err) {
        console.error("Failed to copy text: ", err)
      }
      document.body.removeChild(textArea)
    } else {
      try {
        await navigator.clipboard.writeText(value)
        setCopied({ ...copied, [key]: true })
      } catch (err) {
        console.error("Failed to copy text: ", err)
      }
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setCopied({ founders: false, demo: false })
    }, 2000)

    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div className="flex flex-col gap-8 sm:gap-12">
      <div className="flex flex-col pt-16 sm:pt-24 px-4">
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
                  item.href
                    ? window.open(item.href, "_blank")
                    : copyToClipboard(item.value, item.key)
                }
              >
                <div className="flex flex-row items-center justify-center w-fit p-1 border border-gray-200 rounded-md group-hover:bg-gray-50 transition-all duration-300">
                  <ArrowUpRightIcon className="w-2 h-2" />
                </div>
                <p className="text-sm text-gray-500 pb-[1px] group-hover:text-gray-950 transition-all duration-300">
                  {item.value}
                </p>
                {copied[item.key as keyof typeof copied] && (
                  <span className="text-xs text-purple-600 ml-1">Copied!</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SectionContact
