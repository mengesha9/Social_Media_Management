"use client"

import React, { useState } from "react"

import { DEFAULT_TEMPLATE } from "@/lib/constants/template-data"
import { Template } from "@/lib/types/template"

import {
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel"
import TemplateCard from "@/components/interface/card/template/template-card"
import ArrowPagination from "@/components/interface/pagination/arrow-pagination"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"

import AsideNavigation from "@/components/navigation/aside-navigation"

interface HotTemplatesProps {
  templates: Template[]
  isLoading: boolean
  title?: string
  subtitle?: string
}

const HotTemplates = ({
  templates,
  isLoading,
  title = "Popular templates",
  subtitle,
}: HotTemplatesProps) => {
  const [api, setApi] = useState<CarouselApi>()

  let content

  if (isLoading) {
    content = (
      <CarouselItem>
        <TemplateCard
          template={DEFAULT_TEMPLATE}
          isLoading={true}
          theme="dark"
        />
      </CarouselItem>
    )
  } else {
    // Filter templates to only show hot templates, including undefined cases
    const hotTemplates = templates.filter((template) => {
      return template.hotTemplate !== false
    })
    content = hotTemplates.map((template: Template, index) => (
      <CarouselItem key={`template-${index}`}>
        <TemplateCard template={template} isLoading={isLoading} theme="dark" />
      </CarouselItem>
    ))
  }

  return (
    <SectionLayout flexDirection="column">
      <StandardHeader
        title={title}
        subtitle={subtitle}
        className="justify-between items-center"
      >
        <SectionLayout
          flexDirection="row"
          className="gap-2"
          horizontalPadding="none"
        >
          <ArrowPagination
            onPrev={() => api?.scrollPrev()}
            onNext={() => api?.scrollNext()}
          />
          <AsideNavigation openButton={true} />
        </SectionLayout>
      </StandardHeader>
      <Carousel setApi={setApi}>
        <CarouselContent>{content}</CarouselContent>
      </Carousel>
    </SectionLayout>
  )
}

export default HotTemplates
