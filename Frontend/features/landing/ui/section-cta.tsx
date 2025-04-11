"use client"

import React from "react"
import HeaderButton from "./header-button"
import Header from "../header/header"
import Link from "next/link"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { useRouter } from "next/navigation"

const SectionCta = () => {
  const router = useRouter()

  return (
    <div className="bg-background-secondary relative overflow-hidden px-4 pt-8 pb-20 sm:pt-12 sm:pb-32">
      <div className="mx-auto max-w-screen-xl">
        {/* Container with border and gradient */}
        <div className="border-background/50 relative mx-auto max-w-4xl overflow-hidden rounded-2xl border bg-gradient-to-br from-[rgb(12,3,42)] to-[rgb(40,20,80)] backdrop-blur-sm">
          {/* Dotted background pattern */}
          <div
            className="pointer-events-none absolute top-0 left-0 h-[40%] w-full opacity-30"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='12' cy='12' r='2' fill='rgba(200, 200, 200, 0.8)'/%3E%3C/svg%3E")`,
              backgroundSize: "24px 24px",
              maskImage:
                "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
            }}
          />

          {/* Simple background gradient */}
          <div className="absolute inset-0 opacity-40">
            <div className="bg-primary absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-10 blur-[180px]"></div>
          </div>

          <div className="relative z-10 w-full py-20">
            <div className="mx-auto flex w-full max-w-screen-lg flex-col gap-10 px-4 text-center">
              <Header
                title="Build your Twitter agent today"
                subtitle="Launch agents in minutes and start growing your brand"
                size="xl"
                mode="white"
              />

              <div className="mx-auto mt-6 flex flex-col justify-center gap-4 sm:flex-row">
                <div className="hidden justify-center sm:flex">
                  <Link href="/contact">
                    <HeaderButton
                      variant="outline"
                      size="md"
                      className="bg-background/10 text-background w-fit"
                      insetBorder={true}
                      onClick={() => {
                        router.push("/contact")
                      }}
                    >
                      Contact Us
                    </HeaderButton>
                  </Link>
                </div>
                <div className="flex justify-center">
                  <HeaderButton
                    variant="primary"
                    size="md"
                    icon={ArrowRightIcon}
                    hoverEffect={true}
                    className="w-fit"
                    onClick={() => {
                      router.push("/accounts/sign-up")
                    }}
                  >
                    Deploy Your Agent Now
                  </HeaderButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionCta
