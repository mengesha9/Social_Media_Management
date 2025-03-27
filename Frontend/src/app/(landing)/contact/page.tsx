"use client"

import React from "react"
import SectionContact from "@/components/landing/sections/section-contact"
import SectionQuestions from "@/components/landing/sections/section-questions"

const ContactPage = () => {
  return (
    <main className="flex flex-col h-fit relative gap-16 sm:gap-32 ">
      <SectionContact />
      <SectionQuestions />
    </main>
  )
}
export default ContactPage
