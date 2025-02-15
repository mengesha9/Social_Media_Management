"use client"

import React, { useEffect, useState } from "react"

import { Template } from "@/lib/types/template"
import { getTemplates } from "@/features/templates/api/use-templates"

import ErrorDisplay from "@/components/interface/error/error-display"
import Separator from "@/components/interface/separator/separator"
import DisplayHeading from "@/components/templates/sections/display/display-heading"
import DisplayContent from "@/components/templates/sections/display/display-content"

import { useIntroControl } from "@/store/layout/intro-control"
import GridSection from "@/components/layout/grid/grid-section"

interface TemplateDisplayProps {
  params: Promise<{ template_id: string }>
}

export default function TemplateDisplay({ params }: TemplateDisplayProps) {
  const { display } = useIntroControl()
  const [templateId, setTemplateId] = useState<string | null>(null)
  const { templates, isLoading, error } = getTemplates()
  const [currentTemplate, setCurrentTemplate] = useState<Template | null>(null)

  useEffect(() => {
    const unwrapTemplateId = async () => {
      const newTemplateId = (await params).template_id
      if (newTemplateId) {
        setTemplateId(newTemplateId)
      }
    }

    unwrapTemplateId()
  }, [params])

  useEffect(() => {
    if (templateId && templates.length > 0) {
      const template = templates.find((t) => t.id === templateId)
      setCurrentTemplate(template || null)
    }
  }, [templateId, templates])

  if (error) {
    return <ErrorDisplay message="Failed to load templates" />
  }

  if (!isLoading && !currentTemplate) {
    return <ErrorDisplay message="Template not found" />
  }

  return (
    <GridSection
      columns={display ? 3 : 4}
      gap="lg"
      paddingBottom="lg"
      className={!display ? "w-full px-64 mx-auto" : ""}
    >
      <DisplayHeading template={currentTemplate} isLoading={isLoading} />
      {!isLoading && currentTemplate && <Separator />}
      <DisplayContent template={currentTemplate} isLoading={isLoading} />
    </GridSection>
  )
}
