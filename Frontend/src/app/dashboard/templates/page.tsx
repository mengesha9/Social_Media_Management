import React, { Suspense } from "react"
import PageHeader from "@/components/interface/header/page-header"
import Separator from "@/components/interface/separator/separator"
import PageLayout from "@/components/layout/page-layout"
import TemplateFetch, {
  TemplateSkeleton,
} from "@/features/templates/components/template-fetch"
import { AsideDisplayViewControl } from "@/components/templates/sections/main/aside-display-view-control"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import CreateAgent from "@/components/agents/create-agent"
import ProfileCompletion from "@/features/profile/components/profile-completion"
import setUserViewedPage from "@/lib/database/user/setUserViewedPage"

const TemplatesPage = () => {
  setUserViewedPage("hasViewedTemplates")
  return (
    <PageLayout>
      <div className="flex gap-4">
        <div className="flex-grow">
          <PageHeader title="Templates" />
          <Separator className="mt-4" />
          <Suspense
            fallback={<TemplateSkeleton displayEnvironment="templates" />}
          >
            <TemplateFetch displayEnvironment="templates" />
          </Suspense>
        </div>
        <AsideDisplayViewControl>
          <CreateAgent />
          <ProfileCompletion />
          <VideoTutorial
            header="Learn about templates"
            subtitle="Get started with how to clone and modify agents on Squib"
            footer={true}
            footerContent={{
              message: "Docs",
              link: "/dashboard/templates",
            }}
          />
        </AsideDisplayViewControl>
      </div>
      {/* <AsideDisplay navigation={false} marginTop="sm" paddingTop="none" /> */}
    </PageLayout>
  )
}

export default TemplatesPage
