"use client"

import React from "react"
import Button from "../ui/button"
import Header from "../ui/header"
import Link from "next/link"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { useRouter } from "next/navigation"

const SectionCta = () => {
  const router = useRouter()

  return (
    <div className="bg-[#FAFAFF] overflow-hidden relative pt-8 pb-20 sm:pt-12 sm:pb-32 px-4">
      <div className="max-w-screen-xl mx-auto">
        {/* Container with border and gradient */}
        <div className="relative rounded-2xl border border-white/50 bg-gradient-to-br from-[rgb(12,3,42)] to-[rgb(40,20,80)] backdrop-blur-sm overflow-hidden max-w-4xl mx-auto">
          {/* Dotted background pattern */}
          <div
            className="absolute top-0 left-0 w-full h-[40%] opacity-30 pointer-events-none"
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
            <div className="absolute top-1/2 left-1/2 w-96 h-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9153c5] blur-[180px] opacity-10"></div>
          </div>

          <div className="w-full relative z-10 py-20">
            <div className="flex flex-col gap-10 w-full max-w-screen-lg mx-auto px-4 text-center">
              <Header
                title="Build your Twitter agent today"
                subtitle="Launch agents in minutes and start growing your brand"
                size="xl"
                mode="white"
              />

              <div className="flex flex-col sm:flex-row gap-4 justify-center mx-auto mt-6">
                <div className="hidden sm:flex justify-center">
                  <Link href="/contact">
                    <Button
                      variant="outline"
                      size="md"
                      className="w-fit bg-white/10 text-white"
                      insetBorder={true}
                      onClick={() => {
                        router.push("/contact")
                      }}
                    >
                      Contact Us
                    </Button>
                  </Link>
                </div>
                <div className="flex justify-center">
                  <Button
                    variant="primary"
                    size="md"
                    icon={ArrowRightIcon}
                    hoverEffect={true}
                    className="w-50"
                    onClick={() => {
                      router.push("/accounts/sign-up")
                    }}
                  >
                    Deploy Your Agent Now
                  </Button>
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
