"use client"

import React from "react"

import { cn } from "@/lib/utils"
import { Template } from "@/lib/types/template"

import TemplateBuild from "@/components/interface/card/template/template-build"
import TemplateDescription from "@/components/interface/card/template/template-description"
import { Skeleton } from "@/components/ui/skeleton"

import TemplateOptions from "@/features/templates/components/template-options"
import { TemplateType } from "@/lib/enums/template"

const TemplateHeader = ({
  template,
  theme = "light",
}: {
  template: Template | null
  theme?: "light" | "dark"
}) => {
  const { name, id, type } = template || {}

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-row justify-between items-center">
          <span
            className={cn(
              theme === "dark" ? "text-white" : "text-gray-900",
              "text-lg font-semibold"
            )}
          >
            {name || ""}
          </span>
          <TemplateOptions id={id || ""} />
        </div>
        <TemplateBuild type={type as TemplateType} theme={theme} />
      </div>
      <TemplateDescription
        template={template}
        theme={theme}
        heightLimit={true}
        showOnlyBasic={true}
      />
    </div>
  )
}

export default TemplateHeader
