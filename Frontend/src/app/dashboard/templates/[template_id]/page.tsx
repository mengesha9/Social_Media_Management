import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import TemplateDisplay from "@/features/templates/newComponents/template-display"
import Separator from "@/components/interface/separator/separator"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import getTemplate from "@/lib/database/templates/getTemplate"
import ErrorDisplay from "@/components/interface/error/error-display"
import GridSection from "@/components/layout/grid/grid-section"
import { Skeleton } from "@/components/ui/skeleton"
import SectionLayout from "@/components/layout/section-layout"
import { Suspense } from "react"

interface Params {
  params: Promise<{ template_id: string }>
}

export default function Page({ params }: Params) {
  return (
    <PageLayout>
      <PageHeader title="Templates" />
      <Separator className="mt-6" />
      <GridLayout columns={4} fullScreen>
        <Suspense fallback={<TemplateSkeleton />}>
          <TemplateFetch params={params} />
        </Suspense>
        <AsideDisplay />
      </GridLayout>
    </PageLayout>
  )
}

const TemplateFetch = async ({ params }: Params) => {
  const { template_id } = await params
  const template = await getTemplate(template_id)
  if (!template) {
    return <ErrorDisplay message="Template not found" />
  }
  return <TemplateDisplay template={template} />
}

const TemplateSkeleton = () => {
  return (
    <GridSection columns={3} gap="lg" paddingBottom="lg">
      <SectionLayout flexDirection="column" className="gap-4">
        <SectionLayout
          flexDirection="row"
          horizontalPadding="none"
          className="justify-between"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-6 w-24" />
          </div>
          <Skeleton className="h-10 w-32" />
        </SectionLayout>
      </SectionLayout>
      <Separator />
      <SectionLayout flexDirection="column" className="gap-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={`${i}-skeleton`} className="flex flex-col gap-2">
            <Skeleton className="h-10 w-64" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-6 w-24" />
            </div>
          </div>
        ))}
      </SectionLayout>
    </GridSection>
  )
}
