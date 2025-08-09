import LandingFooter from "@/features/landing/landing-footer"
import LandingNavigation from "@/features/landing/navigation/landing-navigation"
import React from "react"

const LandingPageLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div
      style={{
        backgroundImage: "url('/branding/internal/backgrounds/bg-frame.png')",
        backgroundSize: "auto",
        backgroundPosition: "center",
        backgroundRepeat: "repeat",
        backgroundBlendMode: "overlay",
        backgroundAttachment: "fixed",
      }}
      className="bg-background min-h-screen"
    >
      <LandingNavigation />
      <main className="pt-16">{children}</main>
      <LandingFooter />
    </div>
  )
}

export default LandingPageLayout
