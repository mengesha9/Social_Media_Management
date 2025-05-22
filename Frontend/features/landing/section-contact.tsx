import {
  ArrowUpRightIcon,
  PhoneIcon,
  PresentationChartBarIcon,
} from "@heroicons/react/24/outline"
import React, { useEffect, useState } from "react"
import Header from "./header/header"
import Cal, { getCalApi } from "@calcom/embed-react"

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

  useEffect(() => {
    ;(async function () {
      const cal = await getCalApi({ namespace: "demo" })
      cal("ui", { hideEventTypeDetails: false, layout: "month_view" })
    })()
  }, [])

  const copyToClipboard = async (value: string, key: string) => {
    if (!navigator.clipboard) {
      const textArea = document.createElement("textarea")
      textArea.value = value
      document.body.appendChild(textArea)
      textArea.select()
      try {
        document.execCommand("copy")
        setCopied({ ...copied, [key]: true })
      } catch {}
      document.body.removeChild(textArea)
    } else {
      try {
        await navigator.clipboard.writeText(value)
        setCopied({ ...copied, [key]: true })
      } catch {}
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
      <div className="flex flex-col px-4 pt-16 sm:pt-24">
        <Header
          title="Contact Squib"
          subtitle="Have questions? We'd love to hear from you. Send us a message and we'll respond wickedly fast."
          defaultView
        />
      </div>
      <Cal
        namespace="demo"
        calLink="team/squib/demo"
        style={{ width: "100%", height: "100%", overflow: "scroll" }}
        config={{ layout: "month_view" }}
      />
      <div className="mx-auto flex w-full max-w-screen-md flex-col gap-4 px-4 sm:flex-row">
        {content.map((item, index) => (
          <div
            className="flex flex-1 flex-col gap-8 rounded-lg border border-gray-200 bg-white p-4"
            key={index}
          >
            <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-2">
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
                className="group flex h-5 cursor-pointer flex-row items-center gap-2"
                onClick={() =>
                  item.href
                    ? window.open(item.href, "_blank")
                    : copyToClipboard(item.value, item.key)
                }
              >
                <div className="flex w-fit flex-row items-center justify-center rounded-md border border-gray-200 p-1 transition-all duration-300 group-hover:bg-gray-50">
                  <ArrowUpRightIcon className="h-2 w-2" />
                </div>
                <p className="pb-[1px] text-sm text-gray-500 transition-all duration-300 group-hover:text-gray-950">
                  {item.value}
                </p>
                {copied[item.key as keyof typeof copied] && (
                  <span className="ml-1 text-xs text-purple-600">Copied!</span>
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
