"use client"

import GridSection from "@/components/layout/grid/grid-section"
import SectionLayout from "@/components/layout/section-layout"

import ProfileCompletion from "@/features/profile/components/profile-completion"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import AsideNavigation from "@/components/navigation/aside-navigation"
import { useIntroControl } from "@/store/layout/intro-control"

const AsideDisplay = ({
  paddingTop = "default",
  marginTop = "none",
  navigation = true,
  fullHeight = false,
}: {
  paddingTop?: "default" | "none"
  marginTop?: "none" | "sm"
  navigation?: boolean
  fullHeight?: boolean
}) => {
  const { display } = useIntroControl()

  if (!display) {
    return null
  }

  return (
    <GridSection
      columns={display ? 1 : 0}
      type="background-box"
      className={display ? "mr-4" : ""}
      paddingTop={paddingTop}
      marginTop={marginTop}
      fullHeight={fullHeight}
    >
      <SectionLayout flexDirection="column">
        <SectionLayout
          flexDirection="row"
          className="justify-end"
          horizontalPadding="none"
        >
          {navigation && <AsideNavigation openButton={false} />}
        </SectionLayout>
        <SectionLayout flexDirection="column" horizontalPadding="none">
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
        </SectionLayout>
      </SectionLayout>
    </GridSection>
  )
}

export default AsideDisplay
