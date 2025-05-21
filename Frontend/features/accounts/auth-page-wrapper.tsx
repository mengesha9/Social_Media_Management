import Logo from "@/components/interface/logo"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import "@/styles/auth-styles.css"
import { cn } from "@/utils/ui/utils"
import Link from "next/link"
import React from "react"

interface AuthPageWrapperProps {
  currentRoute:
    | "sign-in"
    | "sign-up"
    | "forgot-password"
    | "reset-password"
    | "pending-access"
    | "update-password"
  children: React.ReactNode
}

export default function AuthPageWrapper({
  currentRoute,
  children,
}: AuthPageWrapperProps) {
  const messageContent: Record<string, { title: string; description: string }> =
    {
      "sign-in": {
        title: "Log in to your account",
        description: "Enter the world of Agents by Squib",
      },
      "sign-up": {
        title: "Create an account",
        description: "Enter the world of Agents by Squib",
      },
      "forgot-password": {
        title: "Forgot your password",
        description:
          "Enter your email and we'll send you a link to reset your password",
      },
      "pending-access": {
        title: "Pending Access",
        description:
          "Welcome to Agents by Squib! Your account has been created and is awaiting approval.",
      },
      "update-password": {
        title: "Update Password",
        description:
          "Enter your new password and confirm it to update your password",
      },
    }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-screen-xl flex-col overflow-hidden px-4 py-6">
      <nav className="flex items-center justify-between">
        <Logo href="/" />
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
                Create
              </Link>
            </>
          )}
          {(currentRoute === "sign-up" ||
            currentRoute === "forgot-password" ||
            currentRoute === "reset-password") && (
            <>
              <p className="text-sm">Already have an account?</p>
              <Link
                href="/accounts/sign-in"
                className={cn(
                  buttonVariants({ variant: "link" }),
                  "p-0 text-sm"
                )}
              >
                Login
              </Link>
            </>
          )}
        </div>
      </nav>
      <div
        className={cn(
          "mx-auto mt-24 flex w-full flex-col items-center gap-4",
          currentRoute === "pending-access"
            ? "sm:max-w-[400px]"
            : "sm:max-w-[320px]"
        )}
      >
        {currentRoute !== "forgot-password" && (
          <div className="flex flex-col items-center gap-2">
            <h3 className="text-2xl font-semibold">
              {messageContent[currentRoute].title}
            </h3>
            <p className="text-center text-base text-gray-500">
              {messageContent[currentRoute].description}
            </p>
          </div>
        )}
        {(currentRoute === "sign-in" || currentRoute === "sign-up") && (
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
        )}
        {currentRoute === "forgot-password" && children}
        {currentRoute === "pending-access" && children}
        {currentRoute === "update-password" && children}
      </div>
      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
