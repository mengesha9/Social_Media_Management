import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import TemplateDisplay from "@/features/templates/components/template-display"
import Separator from "@/components/interface/separator/separator"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"

interface Params {
  params: Promise<{ template_id: string }>
}

export default function Page({ params }: Params) {
  return (
    <PageLayout>
      <PageHeader title="Templates" />
      <Separator className="mt-6" />
      <GridLayout columns={4} fullScreen>
        <TemplateDisplay params={params} />
        <AsideDisplay />
      </GridLayout>
    </PageLayout>
  )
}
