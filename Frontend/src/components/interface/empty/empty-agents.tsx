"use client"

import React from "react"

import Image from "next/image"
import SectionLayout from "@/components/layout/section-layout"
import getPublicUrl from "@/lib/getPublicUrl"
import { cn } from "@/lib/utils"

const EmptyAgents = ({
  className,
  paddingTop = "default",
  message = "You haven’t built or deployed any AI agents yet. Get started by creating your first Twitter AI agent and see the platform in action. More agent options are being added soon!",
}: {
  className?: string
  paddingTop?: "default" | "none"
  message?: string
}) => {
  const paddingTopClasses = {
    default: "pt-32",
    none: "",
  }

  return (
    <SectionLayout
      flexDirection="column"
      className={cn(
        `items-center mx-auto max-w-xl`,
        paddingTopClasses[paddingTop],
        className
      )}
      gap="md"
    >
      <Image
        src={`${getPublicUrl()}/branding/internal/illustrations/illustration-1.svg`}
        alt="AI Agent"
        width={140}
        height={140}
      />
      <p className="text-center text-gray-500">{message}</p>
    </SectionLayout>
  )
}

export default EmptyAgents
