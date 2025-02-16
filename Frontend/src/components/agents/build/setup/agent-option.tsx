"use client"

import StandardBadge from "@/components/interface/badge/standard-badge"
import Card from "@/components/interface/card/card"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import getPublicUrl from "@/lib/getPublicUrl"
import {
  ArrowRightIcon,
  ChevronRightIcon,
  UserCircleIcon,
} from "@heroicons/react/24/outline"
import Image from "next/image"
import React, { useState } from "react"

const brandLogos = {
  x: `${getPublicUrl()}/branding/external/illustrations/x-illustration.svg`,
  linkedin: `${getPublicUrl()}/branding/external/illustrations/linkedin-illustration.svg`,
  slack: `${getPublicUrl()}/branding/external/illustrations/slack-illustration.svg`,
  discord: `${getPublicUrl()}/branding/external/illustrations/discord-illustration.svg`,
  telegram: `${getPublicUrl()}/branding/external/illustrations/telegram-illustration.svg`,
  facebook: `${getPublicUrl()}/branding/external/illustrations/facebook-illustration.svg`,
  instagram: `${getPublicUrl()}/branding/external/illustrations/instagram-illustration.svg`,
}

const comingSoonLogos = [
  "linkedin",
  "slack",
  "discord",
  "telegram",
  "facebook",
  "instagram",
]

const AgentOption = ({
  status = "coming-soon",
  type = "coming-soon",
  title,
  description,
  image,
  theme = "light",
  buttonText = "Notify me when this happens",
  features = [],
  onClick = () => {},
}: {
  status?: "coming-soon" | "popular"
  type?: "x" | "coming-soon"
  title: string
  description: string
  image?: string
  theme?: "light" | "dark"
  buttonText?: string
  features?: {
    title: string
    description: string
  }[]
  onClick?: () => void
}) => {
  const [showFeatures, setShowFeatures] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const statusLabel = status === "coming-soon" ? "Coming soon" : "Most popular"

  const handleShowMore = () => {
    setShowMore((prev) => !prev)
  }

  const handleShowFeatures = () => {
    setShowMore(false)
    setShowFeatures((prev) => !prev)
  }

  const featureSection = (
    <SectionLayout
      flexDirection="column"
      gap="md"
      className="-mt-2 px-4 pt-5 pb-3 mx-2 bg-gray-50 rounded-lg border border-gray-200"
    >
      <StandardHeader
        title="Features"
        size="xs"
        className="justify-between items-center"
      >
        <Button
          className="w-fit"
          variant="outline"
          size="sm"
          onClick={handleShowFeatures}
        >
          <span>{showFeatures ? "Hide" : "View"}</span>
        </Button>
      </StandardHeader>
      {showFeatures && (
        <SectionLayout
          flexDirection="column"
          gap="md"
          horizontalPadding="none"
          className="pb-6"
        >
          {showMore && features && features.length > 0
            ? features.map((feature, index) => (
                <div key={index} className="flex flex-row items-center gap-4">
                  <div className="flex justify-center items-center rounded-md bg-white border border-gray-300 p-2 shadow-sm">
                    <UserCircleIcon className="w-6 h-6 text-gray-500" />
                  </div>
                  <div className="flex flex-col gap-[2px]">
                    <div className="text-sm font-medium">{feature.title}</div>
                    <div className="text-sm font-light">
                      {feature.description}
                    </div>
                  </div>
                </div>
              ))
            : features.slice(0, 2).map((feature, index) => (
                <div key={index} className="flex flex-row items-center gap-4">
                  <div className="flex justify-center items-center rounded-md bg-white border border-gray-300 p-2 shadow-sm">
                    <UserCircleIcon className="w-6 h-6 text-gray-500" />
                  </div>
                  <div className="flex flex-col gap-[2px]">
                    <div className="text-sm font-medium">{feature.title}</div>
                    <div className="text-sm font-light">
                      {feature.description}
                    </div>
                  </div>
                </div>
              ))}
          {!showMore && (
            <Button
              className="w-fit text-purple-700 p-0"
              variant="link"
              size="sm"
              onClick={handleShowMore}
            >
              <span>See more</span>
              <ChevronRightIcon className="w-4 h-4" />
            </Button>
          )}
        </SectionLayout>
      )}
    </SectionLayout>
  )

  return (
    <SectionLayout flexDirection="column" gap="none" horizontalPadding="none">
      <Card direction="row" type="default" theme={theme} className="shadow-sm">
        <SectionLayout
          flexDirection="column"
          gap={type === "coming-soon" ? "md" : "lg"}
          horizontalPadding="none"
          className="w-[70%]"
        >
          <SectionLayout
            flexDirection="column"
            gap="sm"
            horizontalPadding="none"
          >
            <StandardBadge type={theme === "dark" ? "primary" : "secondary"}>
              {statusLabel}
            </StandardBadge>
            <StandardHeader
              title={title}
              className="flex-row-reverse justify-end"
              direction="row"
              containerGap="xs"
              theme={theme}
              size="md"
            >
              {type !== "coming-soon" && image && (
                <Image src={image} alt={title} width={24} height={24} />
              )}
            </StandardHeader>
            <span
              className={`text-sm ${
                theme === "dark" ? "text-white" : "text-gray-700"
              } font-light`}
            >
              {description}
            </span>
          </SectionLayout>
          {type === "coming-soon" ? (
            <Button
              className="w-fit"
              variant="outline"
              size="sm"
              onClick={onClick}
            >
              <span>{buttonText}</span>
            </Button>
          ) : (
            <Button className="w-fit" size="sm" onClick={onClick}>
              <span>{buttonText}</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Button>
          )}
        </SectionLayout>
        <SectionLayout
          flexDirection="row"
          horizontalPadding="none"
          className="w-[30%] justify-end items-center pr-10"
        >
          {type === "coming-soon" ? (
            comingSoonLogos.map((logo, index) => (
              <Image
                key={index}
                src={`${getPublicUrl()}/branding/external/illustrations/${logo}-illustration.svg`}
                alt={logo}
                width={64}
                height={64}
                className={`${index !== 0 ? "-ml-10" : ""}`}
                priority
              />
            ))
          ) : (
            <Image
              src={brandLogos[type]}
              alt={title}
              width={80}
              height={80}
              priority
            />
          )}
        </SectionLayout>
      </Card>
      {type !== "coming-soon" &&
        features &&
        features.length > 0 &&
        featureSection}
    </SectionLayout>
  )
}

export default AgentOption
