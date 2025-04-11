"use client"

import SectionContact from "@/features/landing/section-contact"
import SectionQuestions from "@/features/landing/section-questions"
import React from "react"

const ContactPage = () => {
  return (
    <main className="relative flex h-fit flex-col gap-16 sm:gap-32">
      <SectionContact />
      <SectionQuestions />
    </main>
  )
}
export default ContactPage
