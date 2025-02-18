"use client"
import TemplateCard from "@/components/interface/card/template/template-card"
import StandardHeader from "@/components/interface/header/standard-header"
import ArrowPagination from "@/components/interface/pagination/arrow-pagination"
import SectionLayout from "@/components/layout/section-layout"
import AsideNavigation from "@/components/navigation/aside-navigation"
import {
  CarouselApi,
  CarouselItem,
  CarouselContent,
  Carousel,
} from "@/components/ui/carousel"
import { Template } from "@/lib/types/template"
import React, { useState } from "react"

export default function HotTemplates({
  templates,
  title = "Hot Templates",
  subtitle = "Check out our most popular templates",
}: {
  templates: Template[]
  title?: string
  subtitle?: string
}) {
  const [api, setApi] = useState<CarouselApi>()
  return (
    <SectionLayout flexDirection="column">
      <StandardHeader
        title={title}
        subtitle={subtitle}
        className="justify-between items-center"
      >
        {templates.length > 1 && (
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
        )}
      </StandardHeader>
      <Carousel setApi={setApi}>
        <CarouselContent>
          {templates.map((template: Template, index) => (
            <CarouselItem key={`template-${index}`}>
              <TemplateCard template={template} theme="dark" />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </SectionLayout>
  )
}
