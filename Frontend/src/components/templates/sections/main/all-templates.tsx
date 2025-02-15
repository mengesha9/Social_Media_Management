"use client"

import React from "react"

import {
  AdjustmentsHorizontalIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline"

import { DEFAULT_TEMPLATE } from "@/lib/constants/template-data"
import { Template } from "@/lib/types/template"

import { useSearch } from "@/hooks/use-search"

import { Button } from "@/components/ui/button"
import TemplateCard from "@/components/interface/card/template/template-card"
import StandardInput from "@/components/interface/input/standard-input"
import StandardHeader from "@/components/interface/header/standard-header"
import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"

interface AllTemplatesProps {
  templates: Template[]
  isLoading: boolean
  title?: string
  subtitle?: string
  filter?: boolean
}

const AllTemplates = ({
  templates,
  isLoading,
  title = "All templates",
  subtitle,
  filter = true,
}: AllTemplatesProps) => {
  const { handleSearch, filteredTemplates } = useSearch({
    templates,
  })

  let templateFeed

  if (isLoading) {
    templateFeed = (
      <>
        {Array.from({ length: 4 }, (_, index) => (
          <TemplateCard
            key={`template-${index + 1}`}
            template={DEFAULT_TEMPLATE}
            isLoading={true}
          />
        ))}
      </>
    )
  } else if (filteredTemplates) {
    templateFeed = filteredTemplates.map((template: Template, index) => (
      <TemplateCard
        key={`template-${index}`}
        template={template}
        isLoading={isLoading}
      />
    ))
  }

  return (
    <SectionLayout flexDirection="column">
      <StandardHeader
        title={title}
        subtitle={subtitle}
        direction="column"
        containerGap="sm"
      >
        {filter && (
          <SectionLayout
            flexDirection="row"
            className="justify-between items-center"
            horizontalPadding="none"
          >
            <Button variant="outline">
              More Filters <AdjustmentsHorizontalIcon className="w-4 h-4" />
            </Button>
            <StandardInput
              placeholder="Search"
              id="search"
              onChange={handleSearch}
              className="w-64"
              leftIconElement={MagnifyingGlassIcon}
            />
          </SectionLayout>
        )}
      </StandardHeader>
      <GridLayout columns={2} gap="sm">
        {templateFeed}
      </GridLayout>
    </SectionLayout>
  )
}

export default AllTemplates
