import LandingMain from "@/features/landing/landing-main"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Persona by Squib",
  description:
    "We build digital twins of companies and brands to grow them hands free on social media. Our agents post, comment, and engage just like you.",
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
