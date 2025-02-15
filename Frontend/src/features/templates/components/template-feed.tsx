"use client"

import React, { useEffect, useState } from "react"

import { CategoryType, Template } from "@/lib/types/template"
import { getTemplates } from "../api/use-templates"

import CategoryDisplay from "@/components/templates/sections/main/category-display"
import Separator from "@/components/interface/separator/separator"
import HotTemplates from "@/components/templates/sections/main/hot-templates"
import AllTemplates from "@/components/templates/sections/main/all-templates"
import GridSection from "@/components/layout/grid/grid-section"
import { useIntroControl } from "@/store/layout/intro-control"

const TemplateFeed = ({
  config = {
    hot: {
      display: true,
    },
    categories: {
      display: true,
    },
    all: {
      display: true,
      filter: true,
      count: "unlimited",
    },
  },
  paddingTop = "default",
  paddingBottom = "md",
}: {
  config?: {
    hot: {
      display: boolean
      title?: string
      subtitle?: string
    }
    categories: {
      display: boolean
      title?: string
      subtitle?: string
    }
    all: {
      display: boolean
      title?: string
      subtitle?: string
      filter?: boolean
      count?: string | number
    }
  }
  paddingTop?: "default" | "none"
  paddingBottom?: "sm" | "md" | "lg" | "none"
}) => {
  const { display } = useIntroControl()
  const [selectedCategories, setSelectedCategories] = useState<CategoryType[]>(
    []
  )
  const { templates, isLoading, error } = getTemplates()

  const handleCategoryClick = (category: CategoryType) => {
    if (selectedCategories.includes(category)) {
      setSelectedCategories((prevCategories) =>
        prevCategories.filter((c) => c !== category)
      )
    } else {
      setSelectedCategories((prevCategories) => [...prevCategories, category])
    }
  }

  const filteredTemplates = templates.filter((template) => {
    if (selectedCategories.length === 0) {
      return true
    }

    return selectedCategories.some((category) => template.category === category)
  })

  return (
    <GridSection
      columns={display ? 3 : 4}
      gap="sm"
      paddingBottom={paddingBottom}
      paddingTop={paddingTop}
    >
      {config?.hot?.display && (
        <>
          <HotTemplates
            templates={templates}
            isLoading={isLoading}
            title={config.hot.title}
            subtitle={config.hot.subtitle}
          />
          <Separator />
        </>
      )}
      {config?.categories?.display && (
        <CategoryDisplay
          selectedCategories={selectedCategories}
          onCategoryClick={handleCategoryClick}
          title={config.categories.title}
          subtitle={config.categories.subtitle}
        />
      )}
      {config?.all?.display && (
        <AllTemplates
          templates={
            config.all.count === "unlimited"
              ? filteredTemplates
              : filteredTemplates.slice(0, Number(config.all.count))
          }
          isLoading={isLoading}
          title={config.all.title}
          subtitle={config.all.subtitle}
          filter={config.all.filter}
        />
      )}
    </GridSection>
  )
}

export default TemplateFeed
