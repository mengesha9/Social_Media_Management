import React from "react"
import Image from "next/image"
import Link from "next/link"

import { cn } from "@/lib/utils"

import { PlayIcon } from "@heroicons/react/24/solid"

import { buttonVariants } from "@/components/ui/button"
import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import getPublicUrl from "@/lib/getPublicUrl"

interface VideoTutorialProps {
  header?: string
  subtitle?: string
  footer?: boolean
  footerContent?: {
    message: string
    link: string
  }
  size?: "sm" | "md"
}

const VideoTutorial = ({
  header,
  subtitle,
  footer = false,
  footerContent,
  size = "sm",
}: VideoTutorialProps) => {
  return (
    <Card type="default" className="pb-4">
      <StandardHeader
        title={header || ""}
        subtitle={subtitle || ""}
        className="justify-between items-center"
        size="xs"
        containerGap={header && subtitle ? "sm" : "none"}
        direction="column"
      >
        <div
          className={cn(
            "relative w-full h-[130px] overflow-hidden rounded-md group:",
            size === "sm" ? "h-[130px]" : "h-[180px]"
          )}
        >
          <Image
            src={`${getPublicUrl()}/branding/external/videos/video-1.png`}
            alt="Video"
            width={600}
            height={410}
            className="object-cover"
          />
          <div className="absolute bottom-0 left-0 w-full h-full bg-black/20 flex flex-row items-end p-1 backdrop-blur-sm hover:backdrop-blur-[2px] rounded-md overflow-hidden">
            <div className="flex flex-row items-center justify-center w-fit h-fit rounded-full p-2 m-2 bg-white hover:scale-105 hover:shadow-md transition-all duration-300 cursor-pointer">
              <PlayIcon className="w-5 h-5 pl-[1.5px] text-gray-black" />
            </div>
          </div>
        </div>
      </StandardHeader>
      {footer && footerContent && (
        <Link
          href={footerContent?.link || "/"}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "link" }),
            "w-fit px-0 text-sm text-gray-500 hover:text-gray-700"
          )}
        >
          {footerContent?.message}
        </Link>
      )}
    </Card>
  )
}

export default VideoTutorial
