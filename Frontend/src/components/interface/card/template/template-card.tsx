"use client"

import React from "react"

import TemplateHeader from "@/components/interface/card/template/template-header"
import { Template } from "@/lib/types/template"
import Card from "../card"

interface TemplateCardProps {
  template: Template | null
  className?: string
  theme?: "light" | "dark"
}

const TemplateCard = ({
  template,
  className,
  theme = "light",
}: TemplateCardProps) => {
  return (
    <Card
      href={`/dashboard/templates/${template?.id}`}
      className={className}
      theme={theme}
    >
      <TemplateHeader template={template} theme={theme} />
    </Card>
  )
}

export default TemplateCard
