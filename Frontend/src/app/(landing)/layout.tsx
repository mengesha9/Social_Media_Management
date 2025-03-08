import React from "react"
import LandingFooter from "@/components/landing/landing-footer"
import LandingNavigation from "@/components/landing/landing-navigation"

const LandingPageLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div
      style={{
        backgroundImage: "url('/branding/internal/backgrounds/bg-frame.png')",
        backgroundSize: "auto",
        backgroundPosition: "center",
        backgroundRepeat: "repeat",
        backgroundBlendMode: "overlay",
        zIndex: -9999,
      }}
      className="min-h-screen"
    >
      <LandingNavigation />
      <main className="pt-[4rem]">{children}</main>
      <LandingFooter />
    </div>
  )
}

export default LandingPageLayout
