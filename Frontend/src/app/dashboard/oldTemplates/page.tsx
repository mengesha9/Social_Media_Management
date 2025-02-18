import React from "react"

import PageHeader from "@/components/interface/header/page-header"
import Separator from "@/components/interface/separator/separator"
import PageLayout from "@/components/layout/page-layout"
import GridLayout from "@/components/layout/grid/grid-layout"
import TemplateFeed from "@/features/templates/components/template-feed"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import TemplateFetch from "@/features/templates/components/template-fetch"

const TemplatesPage = () => {
  return (
    <PageLayout>
      <PageHeader title="Templates" />
      <Separator className="mt-6" />
      <GridLayout columns={4} fullScreen>
        {/* <TemplateFeed /> */}
        <TemplateMain displayEnvironment="templates" />
        <AsideDisplay navigation={false} marginTop="sm" paddingTop="none" />
      </GridLayout>
    </PageLayout>
  )
}

export default TemplatesPage
