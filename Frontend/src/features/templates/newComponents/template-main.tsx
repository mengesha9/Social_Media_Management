"use client"
import { CategoryType, Template } from "@/lib/types/template"
import React, { useState } from "react"
import { TemplateFetchConfig } from "../components/template-fetch"
import CategoryDisplay from "@/components/templates/sections/main/category-display"
import { getTemplates } from "../api/use-templates"
import AllTemplates from "@/components/templates/sections/main/all-templates"

export default function TemplateMain({
  displayEnvironment,
  initialData,
}: {
  displayEnvironment: "templates" | "overview"
  initialData: Template[]
}) {
  const [selectedCategories, setSelectedCategories] = useState<CategoryType[]>(
    []
  )
  const { templates, isLoading, error } = getTemplates(initialData)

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
    <>
      {displayEnvironment === "templates" && (
        <CategoryDisplay
          selectedCategories={selectedCategories}
          onCategoryClick={handleCategoryClick}
          title={"Categories"}
          subtitle={"Browse by category"}
        />
      )}
      <AllTemplates
        templates={filteredTemplates}
        isLoading={isLoading}
        title={"All Templates"}
        subtitle={"Browse all of our templates"}
        filter={true}
      />
    </>
  )
}
