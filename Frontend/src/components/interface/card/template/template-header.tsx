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
  isLoading,
  theme = "light",
}: {
  template: Template | null
  isLoading: boolean
  theme?: "light" | "dark"
}) => {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-row justify-between items-center">
            <Skeleton className="h-7 w-64" mode={theme} />
            <Skeleton className="h-9 w-9" mode={theme} />
          </div>
          <Skeleton className="h-7 w-24" mode={theme} />
        </div>
        <Skeleton className="h-[70px] w-full" mode={theme} />
      </div>
    )
  }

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
        <TemplateBuild
          type={type as TemplateType}
          isLoading={isLoading}
          theme={theme}
        />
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
