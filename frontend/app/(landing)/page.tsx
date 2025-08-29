import LandingMain from "@/features/landing/landing-main"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Squib - Digital Personas for Agencies",
  description:
    "Create authentic digital personas for your clients that post, engage, and grow their personal brands 24/7. The go-to platform for agencies managing multiple client social accounts.",
}

export default function Home() {
  return (
    <>
      <LandingMain />

      {/* // ! start of new landing page */}
      {/* <LandingHeader />
      <main>
        <LandingHero />
        <LandingFeatures />
      </main> */}
    </>
  )
}
