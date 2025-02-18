import { Template } from "@/lib/types/template"
import React from "react"
import GridSection from "@/components/layout/grid/grid-section"
import HotTemplates from "./hot-templates"
import Separator from "@/components/interface/separator/separator"
import TemplateMain from "./template-main"

export default function TemplateFeed({
  displayEnvironment,
  initialData,
}: {
  displayEnvironment: "templates" | "overview"
  initialData: Template[]
}) {
  return (
    <GridSection
      columns={3}
      gap="sm"
      paddingBottom={displayEnvironment === "templates" ? "md" : "none"}
      paddingTop={displayEnvironment === "templates" ? "default" : "none"}
    >
      {displayEnvironment === "templates" && (
        <>
          <HotTemplates
            templates={initialData?.filter((template) => template.isHot) || []}
            title={"Hot Templates"}
            subtitle={"Check out our most popular templates"}
          />
          <Separator />
        </>
      )}
      <TemplateMain
        displayEnvironment={displayEnvironment}
        initialData={initialData}
      />
    </GridSection>
  )
}
