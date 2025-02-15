import React from "react"

import { Category, CategoryType } from "@/lib/types/template"

import GridLayout from "@/components/layout/grid/grid-layout"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"

import {
  ChatBubbleLeftEllipsisIcon,
  UserIcon,
  BuildingOfficeIcon,
} from "@heroicons/react/24/outline"
import CardButton from "@/components/interface/button/card-button"

const categoryIcons: Record<CategoryType, React.ElementType> = {
  Industry: BuildingOfficeIcon,
  People: UserIcon,
}

const CATEGORIES: Category[] = [
  { label: "Industry", icon: categoryIcons.Industry },
  { label: "People", icon: categoryIcons.People },
]

interface CategoryDisplayProps {
  selectedCategories: CategoryType[]
  onCategoryClick: (category: CategoryType) => void
  title?: string
  subtitle?: string
}

const CategoryDisplay = ({
  selectedCategories,
  onCategoryClick,
  title = "Search by category",
  subtitle,
}: CategoryDisplayProps) => {
  return (
    <SectionLayout flexDirection="column">
      <StandardHeader title={title} subtitle={subtitle} />
      <GridLayout columns={4} gap="sm">
        {CATEGORIES.map((category, index) => (
          <CardButton
            key={index}
            onClick={() => onCategoryClick(category.label)}
            selected={selectedCategories.includes(category.label)}
            icon={category.icon}
            label={category.label}
          />
        ))}
      </GridLayout>
    </SectionLayout>
  )
}

export default CategoryDisplay
