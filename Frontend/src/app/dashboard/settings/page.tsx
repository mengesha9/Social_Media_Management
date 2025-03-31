"use client"

import React, { Suspense } from "react"
import dynamic from "next/dynamic"
import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"

const SettingsLoading = () => {
  return (
    <PageLayout gap="md" paddingBottom="sm">
      <PageHeader title="Settings" />
      <div className="flex justify-center items-center p-12">
        <div className="h-12 w-12 rounded-full animate-spin border-4 border-gray-200 border-t-blue-600"></div>
      </div>
    </PageLayout>
  )
}

// Use dynamic import to defer loading the component that uses useSearchParams
const ProfileSettingsContent = dynamic(
  () => import("@/features/profile/components/profile-settings-content"),
  {
    loading: () => <SettingsLoading />,
    ssr: false,
  }
)

const SettingsPage = () => {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <ProfileSettingsContent />
    </Suspense>
  )
}

export default SettingsPage
