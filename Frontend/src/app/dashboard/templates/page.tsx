import React, { Suspense } from "react"

import PageHeader from "@/components/interface/header/page-header"
import Separator from "@/components/interface/separator/separator"
import PageLayout from "@/components/layout/page-layout"
import GridLayout from "@/components/layout/grid/grid-layout"
import AsideDisplay from "@/components/templates/sections/main/aside-display"
import TemplateFetch, {
  TemplateSkeleton,
} from "@/features/templates/newComponents/template-fetch"

const NewTemplatesPage = () => {
  return (
    <PageLayout>
      <PageHeader title="Templates" />
      <Separator className="mt-6" />
      <GridLayout columns={4} fullScreen>
        {/* <TemplateFeed /> */}
        <Suspense
          fallback={<TemplateSkeleton displayEnvironment="templates" />}
        >
          <TemplateFetch displayEnvironment="templates" />
        </Suspense>
        <AsideDisplay navigation={false} marginTop="sm" paddingTop="none" />
      </GridLayout>
    </PageLayout>
  )
}

export default NewTemplatesPage
