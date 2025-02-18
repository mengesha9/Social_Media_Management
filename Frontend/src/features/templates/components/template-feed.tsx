import { Template } from "@/lib/types/template"
import React from "react"
import GridSection from "@/components/layout/grid/grid-section"
import HotTemplates from "./hot-templates"
import Separator from "@/components/interface/separator/separator"
import TemplateMain from "./template-main"
import RecentTemplates from "./template-recents"

type TemplatesView = {
  displayEnvironment: "templates"
  initialData: Template[]
}

type OverviewView = {
  displayEnvironment: "overview"
  initialData: {
    hot: Template[]
    recent: Template[]
  }
}

type TemplateFeedProps = TemplatesView | OverviewView

export default function TemplateFeed({
  displayEnvironment,
  initialData,
}: TemplateFeedProps) {
  return (
    <GridSection
      columns={3}
      gap="sm"
      paddingBottom={displayEnvironment === "templates" ? "md" : "none"}
      paddingTop={displayEnvironment === "templates" ? "default" : "none"}
    >
      <HotTemplates
        templates={
          displayEnvironment === "templates"
            ? initialData.filter((template) => template.isHot)
            : initialData.hot
        }
        title={"Hot Templates"}
        subtitle={"Check out our most popular templates"}
      />
      <Separator />
      {displayEnvironment === "templates" && (
        <TemplateMain
          displayEnvironment={displayEnvironment}
          initialData={initialData}
        />
      )}
      {displayEnvironment === "overview" && (
        <RecentTemplates
          displayEnvironment={displayEnvironment}
          initialData={initialData.recent}
        />
      )}
    </GridSection>
  )
}
