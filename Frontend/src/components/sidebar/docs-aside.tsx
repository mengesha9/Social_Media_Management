"use client"

import Link from "next/link"
import { ContentBlock } from "@/lib/types/docs"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

type HeaderLinkProps = {
  header: ContentBlock
  activeHeader: string | null
}

export const HeaderLink = ({ header, activeHeader }: HeaderLinkProps) => {
  const pathname = usePathname()

  if (
    (header.contentType === "header-1" ||
      header.contentType === "header-2" ||
      header.contentType === "header-3") &&
    "slug" in header.content
  ) {
    return (
      <Link href={`${pathname}#${header.content.slug}`}>
        <h4
          className={cn("text-sm font-regular text-gray-700", {
            "text-gray-900 font-medium": activeHeader === header.content.text,
          })}
        >
          {header.content.text}
        </h4>
      </Link>
    )
  }
}

export default function DocsAside({ headers }: { headers: ContentBlock[] }) {
  const [activeHeader, setActiveHeader] = useState<string | null>(null)

  useEffect(() => {
    const headers = document.querySelectorAll("#section-header")
    if (headers.length > 0) {
      setActiveHeader(headers[0].textContent || null)
    }

    const handleScroll = () => {
      const activeHeader = Array.from(headers).find((header) => {
        const rect = header.getBoundingClientRect()
        return rect.top <= 160 && rect.bottom <= 180 && rect.bottom >= 160
      })
      setActiveHeader((prev) => (activeHeader?.textContent || null) ?? prev)
    }

    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <div className="flex flex-col gap-4">
      <h4 className="text-sm font-semibold">On this page</h4>
      <div className="flex flex-col gap-3">
        {headers.map((header: ContentBlock, index: number) => {
          return (
            <HeaderLink
              key={index}
              header={header}
              activeHeader={activeHeader}
            />
          )
        })}
      </div>
    </div>
  )
}
