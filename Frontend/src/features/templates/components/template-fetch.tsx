import getTemplates from "@/lib/database/templates/getTemplates"
import TemplateFeed from "./template-feed"
import { Template } from "@/lib/types/template"
import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import { Skeleton } from "@/components/ui/skeleton"
import Separator from "@/components/interface/separator/separator"
import GridLayout from "@/components/layout/grid/grid-layout"
import Card from "@/components/interface/card/card"
import getOverviewTemplates from "@/lib/database/templates/getOverviewTemplates"

export type TemplateFetchConfig = {
  hot: {
    display: boolean
    title?: string
    subtitle?: string
  }
  categories: {
    display: boolean
    title?: string
    subtitle?: string
  }
  all: {
    display: boolean
    title?: string
    subtitle?: string
    filter?: boolean
    count?: string | number
  }
}

export default async function TemplateFetch({
  displayEnvironment = "templates",
}: {
  displayEnvironment?: "templates" | "overview"
}) {
  if (displayEnvironment === "overview") {
    const templates = await getOverviewTemplates()
    if (!templates) return null
    return (
      <TemplateFeed
        displayEnvironment="overview"
        initialData={templates as { hot: Template[]; recent: Template[] }}
      />
    )
  }

  const templates = await getTemplates({
    limit: 50,
  })
  if (!templates) return null
  return (
    <TemplateFeed
      displayEnvironment="templates"
      initialData={templates as Template[]}
    />
  )
}

export const TemplateSkeleton = ({
  displayEnvironment = "templates",
}: {
  displayEnvironment?: "templates" | "overview"
}) => {
  return (
    <GridSection
      columns={3}
      gap="sm"
      paddingBottom={displayEnvironment === "templates" ? "md" : "none"}
      paddingTop={displayEnvironment === "templates" ? "default" : "none"}
    >
      <SectionLayout flexDirection="column">
        <StandardHeader
          title={"Hot Templates"}
          subtitle={"Check out our most popular templates"}
          className="justify-between items-center"
        >
          <SectionLayout
            flexDirection="row"
            className="gap-2"
            horizontalPadding="none"
          >
            <Skeleton className="h-9 w-9 rounded-md" />
            <Skeleton className="h-9 w-9 rounded-md" />
          </SectionLayout>
        </StandardHeader>
        <Skeleton className="h-[200px] w-full" />
      </SectionLayout>
      <Separator />

      {displayEnvironment === "templates" && (
        <SectionLayout flexDirection="column">
          <StandardHeader
            title={"Categories"}
            subtitle={"Browse by category"}
          />
          <GridLayout columns={4} gap="sm">
            <Skeleton className="flex flex-row h-16 items-center gap-3 rounded-md p-4" />
            <Skeleton className="flex flex-row items-center gap-3 h-16 rounded-md p-4" />
          </GridLayout>
        </SectionLayout>
      )}
      <SectionLayout flexDirection="column">
        <StandardHeader
          title={
            displayEnvironment === "templates"
              ? "All Templates"
              : "Recent Templates"
          }
          subtitle={
            displayEnvironment === "templates"
              ? "Browse all of our templates"
              : "Browse our most recent templates"
          }
          direction="column"
          containerGap="sm"
        >
          {displayEnvironment === "templates" && (
            <SectionLayout
              flexDirection="row"
              className="justify-between items-center"
              horizontalPadding="none"
            >
              <Skeleton className="h-9 w-24 rounded-md" />
              <Skeleton className="h-9 w-24 rounded-md" />
            </SectionLayout>
          )}
        </StandardHeader>
        <GridLayout columns={2} gap="sm">
          {Array.from({ length: 6 }, (_, index) => (
            <Card key={`template-skeleton-${index}`}>
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-row justify-between items-center">
                    <Skeleton className="h-7 w-64" mode="light" />
                    <Skeleton className="h-9 w-9" mode="light" />
                  </div>
                  <Skeleton className="h-7 w-24" mode="light" />
                </div>
                <Skeleton className="h-[70px] w-full" mode="light" />
              </div>
            </Card>
          ))}
        </GridLayout>
      </SectionLayout>
    </GridSection>
  )
}
