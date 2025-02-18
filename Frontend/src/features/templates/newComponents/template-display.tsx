"use client"
import ErrorDisplay from "@/components/interface/error/error-display"
import GridSection from "@/components/layout/grid/grid-section"
import DisplayContent from "@/components/templates/sections/display/display-content"
import DisplayHeading from "@/components/templates/sections/display/display-heading"
import { Template } from "@/lib/types/template"
import { Separator } from "@radix-ui/react-dropdown-menu"

interface TemplateDisplayProps {
  template: Template
}

export default function TemplateDisplay({ template }: TemplateDisplayProps) {
  console.log(template)
  if (!template) {
    return <ErrorDisplay message="Template not found" />
  }
  return (
    <GridSection columns={3} gap="lg" paddingBottom="lg">
      <DisplayHeading template={template} isLoading={false} />
      <Separator />
      <DisplayContent template={template} isLoading={false} />
    </GridSection>
  )
}
