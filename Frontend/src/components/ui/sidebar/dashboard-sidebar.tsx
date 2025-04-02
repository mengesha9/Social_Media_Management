import CreateAgent from "@/components/agents/create-agent"
import { AsideDisplayViewControl } from "@/components/templates/sections/main/aside-display-view-control"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import ProfileCompletion from "@/features/profile/components/profile-completion"
import getSidebarData from "@/lib/database/user/getSidebarData"

export default function DashboardSidebar() {
  return (
    <AsideDisplayViewControl>
      <DashboardSidebarFetch />
      {/* <ProfileCompletion /> */}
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
  )
}

const DashboardSidebarFetch = async () => {
  const data = await getSidebarData()
  if (!data) {
    return null
  }
  return <CreateAgent plan={data.plan!} agentCount={data.agentCount} />
}
