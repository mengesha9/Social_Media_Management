"use client"

import SectionContact from "@/features/landing/section-contact"
import SectionQuestions from "@/features/landing/section-questions"

const ContactPage = () => {
  return (
    <main className="bg-background relative flex h-fit flex-col gap-16">
      <SectionContact />
      <SectionQuestions />
    </main>
  )
}
export default ContactPage
