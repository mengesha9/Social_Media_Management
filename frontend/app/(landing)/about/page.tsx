"use client"

import SectionAboutHero from "@/features/landing/section-about-hero"
import SectionMission from "@/features/landing/section-mission"
import SectionTeam from "@/features/landing/section-team"
import SectionTechnology from "@/features/landing/section-technology"
import SectionVision from "@/features/landing/section-vision"
import SectionAboutCTA from "@/features/landing/section-about-cta"
import React from "react"

const AboutPage = () => {
  return (
    <main className="bg-background relative flex h-fit flex-col overflow-x-hidden">
      <div className="relative flex flex-col justify-between gap-0 pb-0 sm:pb-24">
        <SectionAboutHero />
        <SectionMission />
        <SectionTechnology />
        <SectionTeam />
        <SectionVision />
        <SectionAboutCTA />
      </div>
    </main>
  )
}

export default AboutPage