/**
 * Authentication Page Wrapper Component
 *
 * This file provides a consistent layout wrapper for all authentication-related pages.
 * It handles navigation, page titles, descriptions, and conditional rendering based on
 * the current authentication route. The wrapper ensures a unified user experience
 * across sign-in, sign-up, password reset, and other auth flows.
 *
 * Features:
 * - Responsive navigation with contextual links
 * - Dynamic page titles and descriptions
 * - Tab-based navigation for sign-in/sign-up
 * - Consistent styling and layout
 * - Background gradient overlay
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import Logo from "@/components/interface/logo"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import "@/styles/auth-styles.css"
import { cn } from "@/utils/ui/utils"
import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import React from "react"
import DarkModeToggle from "../navigation/dark-mode-toggle"
import SquibIcon from "@/components/interface/squib-icon"

/**
 * Supported authentication routes for the wrapper component
 */
type AuthRoute =
  | "sign-in"
  | "sign-up"
  | "forgot-password"
  | "reset-password"
  | "pending-access"
  | "update-password"

/**
 * Props for the AuthPageWrapper component
 */
interface AuthPageWrapperProps {
  /** The current authentication route being displayed */
  currentRoute: AuthRoute
  /** Child components to render within the wrapper */
  children: React.ReactNode
  /** The href to navigate back to */
  backHref?: string
}

/**
 * Page content configuration for each authentication route
 */
const PAGE_CONTENT: Record<AuthRoute, { title: string; description: string }> =
  {
    "sign-in": {
      title: "Log in to your account",
      description: "Start your journey with HeySquib",
    },
    "sign-up": {
      title: "Create an account",
      description: "Start your journey with HeySquib",
    },
    "forgot-password": {
      title: "Forgot your password",
      description:
        "Enter your email and we'll send you a link to reset your password",
    },
    "pending-access": {
      title: "Pending Access",
      description:
        "Welcome to HeySquib! Your account has been created and is awaiting approval.",
    },
    "update-password": {
      title: "Update Password",
      description:
        "Enter your new password and confirm it to update your password",
    },
    "reset-password": {
      title: "Reset Password",
      description: "Enter your new password to complete the reset process",
    },
  }

/**
 * Routes that should show the "Create account" navigation link
 */
const ROUTES_SHOWING_SIGNUP_LINK: AuthRoute[] = ["sign-in"]

/**
 * Routes that should show the "Login" navigation link
 */
const ROUTES_SHOWING_LOGIN_LINK: AuthRoute[] = [
  "sign-up",
  "forgot-password",
  "reset-password",
]

/**
 * Routes that should display tab navigation between sign-in and sign-up
 */
const ROUTES_WITH_TABS: AuthRoute[] = ["sign-in", "sign-up"]

/**
 * Routes that should hide the page title and description
 */
const ROUTES_HIDING_HEADER: AuthRoute[] = ["forgot-password", "pending-access"]

/**
 * Authentication Page Wrapper Component
 *
 * Provides a consistent layout and navigation structure for all authentication pages.
 * Handles dynamic content, conditional navigation links, and responsive design.
 *
 * The component automatically adjusts its layout and navigation based on the current route,
 * providing contextual links and appropriate page headers for each authentication flow.
 */
export default function AuthPageWrapper({
  currentRoute,
  children,
  backHref,
}: AuthPageWrapperProps) {
  const pageContent = PAGE_CONTENT[currentRoute]
  const showSignupLink = ROUTES_SHOWING_SIGNUP_LINK.includes(currentRoute)
  const showLoginLink = ROUTES_SHOWING_LOGIN_LINK.includes(currentRoute)
  const showTabs = ROUTES_WITH_TABS.includes(currentRoute)
  const showHeader = !ROUTES_HIDING_HEADER.includes(currentRoute)

  /**
   * Renders the navigation links in the top-right corner
   */
  const renderNavigationLinks = () => {
    if (showSignupLink) {
      return (
        <>
          <p className="text-sm">Don&apos;t have an account?</p>
          <Link
            href="/accounts/sign-up"
            className={cn(buttonVariants({ variant: "link" }), "p-0 text-sm")}
          >
            Create
          </Link>
        </>
      )
    }

    if (showLoginLink) {
      return (
        <>
          <p className="text-sm">Already have an account?</p>
          <Link
            href="/accounts/sign-in"
            className={cn(buttonVariants({ variant: "link" }), "p-0 text-sm")}
          >
            Login
          </Link>
        </>
      )
    }

    return null
  }

  /**
   * Renders the page header with title and description
   */
  const renderPageHeader = () => {
    if (!showHeader) return null

    return (
      <div className="flex flex-col items-center gap-2">
        <h3 className="text-2xl font-semibold">{pageContent.title}</h3>
        <p className="text-center text-base text-gray-500">
          {pageContent.description}
        </p>
      </div>
    )
  }

  /**
   * Renders the main content area with appropriate wrapper
   */
  const renderMainContent = () => {
    if (showTabs) {
      return (
        <Tabs
          defaultValue={currentRoute}
          className="flex w-full flex-col gap-4"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="sign-up" asChild>
              <Link
                href="/accounts/sign-up"
                prefetch={currentRoute === "sign-in"}
              >
                Sign up
              </Link>
            </TabsTrigger>
            <TabsTrigger value="sign-in" asChild>
              <Link
                href="/accounts/sign-in"
                prefetch={currentRoute === "sign-up"}
              >
                Log in
              </Link>
            </TabsTrigger>
          </TabsList>
          {children}
        </Tabs>
      )
    }

    return children
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-screen-xl flex-col overflow-hidden px-4 py-6">
      {/* Navigation Header */}
      <nav className="flex items-center justify-between">
        <div className={`flex flex-col ${backHref ? "-mb-14" : ""}`}>
          <Link href="/">
            <SquibIcon className="w-25" />
          </Link>
          {backHref && (
            <Link
              href={backHref}
              className="animate-content-down-1 text-muted-foreground hover:text-foreground mt-8 flex items-center gap-2 transition-colors duration-100"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              Back
            </Link>
          )}
        </div>
        <div className="hidden items-center gap-2 sm:flex">
          <DarkModeToggle />
          {renderNavigationLinks()}
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="mx-auto mt-24 flex w-full flex-col items-center gap-4 sm:max-w-[320px]">
        {renderPageHeader()}
        {renderMainContent()}
      </div>

      {/* Background Gradient */}
      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
