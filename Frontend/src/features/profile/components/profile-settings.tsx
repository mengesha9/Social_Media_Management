"use client"

import React, { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import PageLayout from "@/components/layout/page-layout"
import PageHeader from "@/components/interface/header/page-header"
import AccountPage from "@/components/settings/pages/account-page"
import SubscriptionPage from "@/components/settings/pages/subscription-page"
import SecurityPage from "@/components/settings/pages/security-page"
import NotificationsPage from "@/components/settings/pages/notifications-page"
// import EmailVerifyAlert from "@/features/agents/components/email-verify-alert"
import SettingsMenu from "@/components/settings/settings-menu"

export type SettingsPages =
  | "account"
  | "subscription"
  | "security"
  | "notifications"

const ProfileSettings = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [activePage, setActivePage] = useState<SettingsPages>("account")

  const setActivePageContent = (page: SettingsPages) => {
    setActivePage(page)
  }

  useEffect(() => {
    const handleNavigation = async () => {
      const basePath = `/dashboard/settings`
      const currentActivePage = searchParams.get("activePage")

      if (currentActivePage === null || currentActivePage !== activePage) {
        router.push(`${basePath}?activePage=${activePage}`)
      }
    }

    handleNavigation()
  }, [activePage, router, searchParams])

  let formContent

  switch (activePage) {
    case "account":
      formContent = (
        <>
          <SettingsMenu
            activePage={activePage}
            setActivePageContent={setActivePageContent}
          />
          {/* <EmailVerifyAlert /> */}
          <AccountPage />
        </>
      )
      break
    case "subscription":
      formContent = (
        <>
          <SettingsMenu
            activePage={activePage}
            setActivePageContent={setActivePageContent}
          />
          <SubscriptionPage />
        </>
      )
      break
    case "security":
      formContent = (
        <>
          <SettingsMenu
            activePage={activePage}
            setActivePageContent={setActivePageContent}
          />
          {/* <EmailVerifyAlert /> */}
          <SecurityPage />
        </>
      )
      break
    case "notifications":
      formContent = (
        <>
          <SettingsMenu
            activePage={activePage}
            setActivePageContent={setActivePageContent}
          />
          <NotificationsPage />
        </>
      )
      break
  }

  return (
    <>
      <PageLayout gap="md" paddingBottom="sm">
        <PageHeader title="Settings" />
        {formContent}
      </PageLayout>
    </>
  )
}

export default ProfileSettings
