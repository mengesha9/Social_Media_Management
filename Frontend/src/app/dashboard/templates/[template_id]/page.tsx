import PageHeader from "@/components/interface/header/page-header"
import PageLayout from "@/components/layout/page-layout"
import TemplateDisplay from "@/features/templates/newComponents/template-display"
import Separator from "@/components/interface/separator/separator"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import getTemplates from "@/lib/database/templates/getTemplates"

interface Params {
  params: Promise<{ template_id: string }>
}

export default function Page({ params }: Params) {
  return (
    <PageLayout>
      <PageHeader title="Templates" />
      <Separator className="mt-6" />
      <GridLayout columns={4} fullScreen>
        <TemplateFetch params={params} />
        <AsideDisplay />
      </GridLayout>
    </PageLayout>
  )
}

const TemplateFetch = async ({ params }: Params) => {
  const { template_id } = await params
  const template = await getTemplates({
    id: template_id,
    withCharacter: true,
  })
  return <TemplateDisplay template={template} />
}
