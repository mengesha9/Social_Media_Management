import React, { useState, useEffect } from "react"
import Header from "@/components/landing/ui/header"
import {
  ArrowUpRightIcon,
  ChatBubbleLeftRightIcon,
  ClipboardIcon,
  PhoneIcon,
  PresentationChartBarIcon,
} from "@heroicons/react/24/outline"
import Link from "next/link"
import { motion } from "motion/react"

const content: {
  key: string
  icon: React.ElementType
  label: string
  note: string
  value: string
  type: "copy" | "link"
  href?: string
}[] = [
  {
    key: "sales",
    icon: PresentationChartBarIcon,
    label: "Chat to Sales",
    note: "Speak to our sales team",
    value: "sales@heysquib.com",
    type: "copy",
  },
  {
    key: "demo",
    icon: PhoneIcon,
    label: "Book a Call",
    note: "Schedule an introductory call",
    value: "Book Now",
    type: "link",
    href: "https://calendar.app.google/UsjoJGtWNaVdAsN96",
  },
  {
    key: "support",
    icon: ChatBubbleLeftRightIcon,
    label: "Chat to Support",
    note: "We're here to help",
    value: "support@heysquib.com",
    type: "copy",
  },
]

const SectionContact = () => {
  const [copied, setCopied] = useState({
    sales: false,
    support: false,
    phone: false,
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
      setCopied({ sales: false, support: false, phone: false })
    }, 2000)

    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div className="flex flex-col gap-8 sm:gap-12">
      <div className="flex flex-col pt-48 px-4">
        <Header
          title="Contact Squib"
          subtitle="Have questions? We'd love to hear from you. Send us a message and we'll respond as soon as possible."
          defaultView
        />
      </div>
      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-screen-lg mx-auto px-4">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            key={index}
            className="flex flex-1"
          >
            <motion.div
              initial={{ y: 10 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 + 0.5 }}
              className="flex flex-1"
            >
              <div
                className="bg-white flex flex-col gap-8 flex-1 border border-gray-200 rounded-lg p-4 hover:shadow-sm hover:translate-y-[-2px] transition-all duration-300"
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
                    onClick={
                      item.type === "copy"
                        ? () => copyToClipboard(item.value, item.key)
                        : undefined
                    }
                  >
                    <div className="flex flex-row items-center justify-center w-fit p-1 border border-gray-200 rounded-md group-hover:bg-gray-50 transition-all duration-300">
                      {item.type === "copy" ? (
                        <ClipboardIcon className="w-3 h-3" />
                      ) : (
                        <ArrowUpRightIcon className="w-3 h-3" />
                      )}
                    </div>
                    {item.type === "copy" ? (
                      <p className="text-sm text-gray-500 pb-[1px] group-hover:text-gray-950 transition-all duration-300">
                        {item.value}
                      </p>
                    ) : (
                      <Link
                        href={item.href || ""}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-gray-500 pb-[1px] group-hover:text-gray-950 transition-all duration-300"
                      >
                        {item.value}
                      </Link>
                    )}
                    {copied[item.key as keyof typeof copied] && (
                      <span className="text-xs text-purple-600 ml-1">
                        Copied!
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export default SectionContact
