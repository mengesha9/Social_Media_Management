"use client"

import React from "react"
import { useRouter } from "next/navigation"
import useTemplateAvatars from "@/hooks/template/template-avatars"
import TemplateDescription from "@/components/interface/card/template/template-description"
import TemplateBuild from "@/components/interface/card/template/template-build"
import StandardHeader from "@/components/interface/header/standard-header"
import SectionLayout from "@/components/layout/section-layout"
import AsideNavigation from "@/components/navigation/aside-navigation"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Template } from "@/lib/types/template"
import { TemplateType } from "@/lib/enums/template"

interface DisplayHeadingProps {
  template: Template
  isLoading: boolean
}

const DisplayHeading = ({ template, isLoading }: DisplayHeadingProps) => {
  const router = useRouter()
  const { randomAvatars } = useTemplateAvatars()
  const { name, type, category, character, id } = template

  const handleClone = () => {
    if (id) {
      console.log("Template data being transferred:", template)
      router.push(`/dashboard/ai-agents/newBuild?templateId=${id}`)
    }
  }

  if (isLoading) {
    return (
      <SectionLayout flexDirection="column" className="gap-4">
        <SectionLayout
          flexDirection="row"
          horizontalPadding="none"
          className="justify-between items-center"
        >
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-9 w-20" />
        </SectionLayout>
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-[24px] w-64" />
        <Skeleton className="h-16 w-full" />
      </SectionLayout>
    )
  }

  const adjectives = character?.adjectives || []
  const firstThreeAdjectives = adjectives.slice(0, 3)
  const remainingAdjectives = adjectives.length - 3

  return (
    <SectionLayout flexDirection="column" className="gap-4">
      <StandardHeader
        title={name || ""}
        className="justify-between items-center"
        size="md"
      >
        <SectionLayout
          flexDirection="row"
          className="gap-2"
          horizontalPadding="none"
        >
          <Button variant="outline" onClick={handleClone}>
            Clone
          </Button>
          <AsideNavigation openButton={true} />
        </SectionLayout>
      </StandardHeader>

      <div className="flex flex-wrap gap-2 text-sm text-gray-600">
        {category && (
          <div className="px-3 py-1 bg-gray-100 rounded-full">
            {category.charAt(0).toUpperCase() + category.slice(1)}
          </div>
        )}
        {firstThreeAdjectives.map((adj: string, index: number) => (
          <div key={index} className="px-3 py-1 bg-gray-100 rounded-full">
            {adj}
          </div>
        ))}
        {remainingAdjectives > 0 && (
          <div className="px-3 py-1 bg-gray-100 rounded-full text-gray-500">
            +{remainingAdjectives} more
          </div>
        )}
      </div>

      <TemplateBuild type={type as TemplateType} />
      {/* <TemplateAvatars
        users={users}
        randomAvatars={randomAvatars?.slice(0, 3)}
      /> */}
      <TemplateDescription template={template} heightLimit={false} />
    </SectionLayout>
  )
}

export default DisplayHeading
