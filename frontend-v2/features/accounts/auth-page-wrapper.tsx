import Logo from "@/components/interface/logo"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/utils/ui/utils"
import Link from "next/link"
import React from "react"
import "@/styles/auth-styles.css"

interface AuthPageWrapperProps {
  currentRoute: "sign-in" | "sign-up" | "forgot-password" | "reset-password"
  children: React.ReactNode
}

export default function AuthPageWrapper({
  currentRoute,
  children,
}: AuthPageWrapperProps) {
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
                Login
              </Link>
            </>
          )}
        </div>
      </nav>
      <div className="mx-auto mt-24 flex w-full flex-col items-center gap-4 sm:max-w-[320px]">
        <div className="flex flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Log in to your account</h3>
          <p className="text-base text-gray-500">
            Enter the world of Agents by Squib
          </p>
        </div>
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
      </div>
      <div className="auth-gradient-grid absolute top-0 left-0 h-screen w-screen" />
    </div>
  )
}
