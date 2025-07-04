import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import "@/styles/auth-styles.css"
import { cn } from "@/utils/ui/utils"
import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import React from "react"
import SquibIcon from "@/components/interface/squib-icon"
import SignoutButton from "@/components/custom/sign-out-button"

type AuthRoute =
  | "sign-in"
  | "sign-up"
  | "forgot-password"
  | "reset-password"
  | "checkout"
  | "update-password"

interface AuthPageWrapperProps {
  currentRoute: AuthRoute
  children: React.ReactNode
  backHref?: string
}

const PAGE_CONTENT: Record<AuthRoute, { title: string; description: string }> =
  {
    "sign-in": {
      title: "Log in to your account",
      description: "Start your journey with Persona by Squib",
    },
    "sign-up": {
      title: "Create an account",
      description: "Start your journey with Persona by Squib",
    },
    "forgot-password": {
      title: "Forgot your password",
      description:
        "Enter your email and we'll send you a link to reset your password",
    },
    checkout: {
      title: "Welcome to Persona by Squib!",
      description:
        "Checkout now to get instant access to our platform or schedule a demo.",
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

export default function AuthPageWrapper({
  currentRoute,
  children,
  backHref,
}: AuthPageWrapperProps) {
  const pageContent = PAGE_CONTENT[currentRoute]

  return (
    <div className="relative mx-auto flex min-h-screen max-w-screen-xl flex-col overflow-hidden px-4 py-6">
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
          {currentRoute === "sign-in" && (
            <>
              <p className="text-sm">Don&apos;t have an account?</p>
              <Link
                href="/accounts/sign-up"
                className={cn(
                  buttonVariants({ variant: "link" }),
                  "p-0 text-sm"
                )}
              >
                Sign up
              </Link>
            </>
          )}
          {currentRoute === "sign-up" && (
            <>
              <p className="text-sm">Already have an account?</p>
              <Link
                href="/accounts/sign-in"
                className={cn(
                  buttonVariants({ variant: "link" }),
                  "p-0 text-sm"
                )}
              >
                Log in
              </Link>
            </>
          )}
          {currentRoute === "checkout" && <SignoutButton />}
        </div>
      </nav>

      <div className="mx-auto mt-24 flex w-full flex-col items-center gap-4 sm:max-w-[320px]">
        <div className="flex flex-col items-center gap-2">
          <h3 className="text-center text-2xl font-semibold">
            {pageContent.title}
          </h3>
          <p className="text-muted-foreground text-center text-base">
            {pageContent.description}
          </p>
        </div>
        {(currentRoute === "sign-in" || currentRoute === "sign-up") && (
          <Tabs
            defaultValue={currentRoute}
            className="flex w-full flex-col gap-4"
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="sign-up" asChild>
                <Link href="/accounts/sign-up">Sign up</Link>
              </TabsTrigger>
              <TabsTrigger value="sign-in" asChild>
                <Link href="/accounts/sign-in">Log in</Link>
              </TabsTrigger>
            </TabsList>
            {children}
          </Tabs>
        )}
        {!(currentRoute === "sign-in" || currentRoute === "sign-up") &&
          children}
      </div>

      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
