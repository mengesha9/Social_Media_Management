"use client"

import { motion } from "motion/react"
import Link from "next/link"
import React, { useEffect, useState } from "react"

const content: {
  id: number
  type: "section" | "sub-section"
  sectionId: number
  subSectionId: number
  header: string | null
  content: React.ReactNode | null
}[] = [
  {
    id: 1,
    type: "section",
    sectionId: 0,
    subSectionId: 0,
    header: "Introduction",
    content: (
      <>
        HeySquib, Inc. (&quot;HeySquib,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;)
        provides a social media management platform that helps businesses and individuals manage
        their online presence through content scheduling, publishing, and analytics (the
        &quot;Service&quot;). These Terms of Service (&quot;Terms&quot;) govern your access to and
        use of our Service.
        <br />
        <br />
        HEYSQUIB IS NOT AUTHENTICATED, ENDORSED, OR AFFILIATED WITH ANY SOCIAL MEDIA PLATFORM. WE
        OPERATE IN COMPLIANCE WITH X&apos;S DEVELOPER AGREEMENT AND POLICY. USERS MUST ENSURE THEIR
        USE OF OUR SERVICE COMPLIES WITH ALL APPLICABLE PLATFORM TERMS OF SERVICE.
        <br />
        <br />
        By accessing or using HeySquib, you agree to be legally bound by these Terms and our Privacy
        Policy. The HeySquib Service is intended solely for users physically located in the United
        States of America. By using the Service, you represent and warrant that you are located in
        the USA. While we do not actively block international access, users outside the USA are
        strictly prohibited from using the Service. If you do not agree to these Terms, you must
        discontinue using the Service immediately.
      </>
    ),
  },
  {
    id: 2,
    type: "section",
    sectionId: 1,
    subSectionId: 0,
    header: "Eligibility and Account Creation",
    content: (
      <>
        To use HeySquib, you must be at least 18 years old and legally capable of entering into a
        binding agreement. By using the Service, you represent that you meet these requirements. By
        creating an account on our platform, you acknowledge and agree to a non-binding 12-month
        commitment to work with HeySquib, Inc. This commitment is not legally enforceable and you
        may cancel your subscription at any time for any reason.
        <br />
        <br />
        You are responsible for safeguarding your account credentials. You must notify HeySquib
        immediately if you suspect unauthorized access. We reserve the right to suspend or terminate
        accounts suspected of compromise or misuse. Agency accounts managing multiple clients or
        government-related entities must subscribe to appropriate Enterprise-level access as
        required by platform policies.
      </>
    ),
  },
  {
    id: 3,
    type: "section",
    sectionId: 2,
    subSectionId: 0,
    header: "Payments, Billing and Refund Policy",
    content: (
      <>
        Subscriptions automatically renew on a monthly basis indefinitely until canceled. Users are
        responsible for paying all fees, charges, and expenses incurred during their subscription
        period. By using HeySquib, you agree to pay all amounts due and cover any charges accrued
        over time. All sales are final. Our payment processing is handled through Stripe with
        automated billing, and prices may change at any time without prior notice. HeySquib does not
        offer refunds under any circumstances. If you cancel your subscription, you are still
        required to pay for any outstanding charges or usage fees before cancellation is finalized.
      </>
    ),
  },
  {
    id: 4,
    type: "section",
    sectionId: 3,
    subSectionId: 0,
    header: "Content Management Services",
    content: (
      <>
        HeySquib provides social media content management services. We help you schedule, publish,
        and analyze content on your social media accounts with your explicit authorization.
        <br />
        <br />
        Important Disclaimers:
        <br />
        • We do not claim ownership of any content from social media platforms
        <br />
        • We access social media accounts only as authorized by you
        <br />
        • We do not use social media data for AI training or model development
        <br />
        • We comply with all applicable Developer Agreements and Platform Policies
        <br />
        • Content posted through our Service must comply with each platform&apos;s Terms of Service
        <br />
        <br />
        Users must independently review all content before publication. HeySquib is not responsible
        for content that violates platform policies or causes account restrictions. If content
        causes financial loss, reputational damage, or legal issues, the user assumes full
        responsibility.
      </>
    ),
  },
  {
    id: 5,
    type: "section",
    sectionId: 4,
    subSectionId: 0,
    header: "Data Rights and Platform Compliance",
    content: (
      <>
        We do not claim ownership of any social media content. All social media content remains the
        property of the respective platforms and users. We access this data solely to provide our
        content management services as explicitly authorized by our clients.
        <br />
        <br />
        We will delete or modify any cached social media content within 24 hours of being notified
        that it has been deleted, modified, or made private on the original platform. We respect all
        privacy settings, including protected accounts and blocked users.
        <br />
        <br />
        We do not:
        <br />
        • Sell or redistribute social media data
        <br />
        • Use social media content for surveillance or intelligence gathering
        <br />
        • Monitor sensitive events or profile users based on sensitive information
        <br />
        • Train AI models with social media data
        <br />• Share API access with unauthorized parties
      </>
    ),
  },
  {
    id: 6,
    type: "section",
    sectionId: 5,
    subSectionId: 0,
    header: "Security & Limitations of Liability",
    content: (
      <>
        HeySquib implements industry-standard security measures, including encryption, firewalls,
        and access controls, to protect user data and system integrity. However, no system is
        completely secure, and HeySquib does not guarantee absolute protection against unauthorized
        access, hacking, data breaches, or system failures.
        <br />
        <br />
        HeySquib&apos;s liability per user is strictly limited to the total amount the user has paid
        to HeySquib in the month when the alleged breach or issue occurred. Users agree that
        HeySquib is not responsible for losses due to third-party service failures, unauthorized
        account access, or content management decisions that negatively impact them.
      </>
    ),
  },
  {
    id: 7,
    type: "section",
    sectionId: 6,
    subSectionId: 0,
    header: "Intellectual Property Rights",
    content: (
      <>
        All HeySquib platform features, functionality, and our proprietary technology are the
        exclusive property of HeySquib and are protected under applicable intellectual property
        laws. This does not include any social media content, which remains the property of the
        respective platforms and users.
        <br />
        <br />
        Users are granted a limited, non-exclusive, non-transferable right to access and use the
        platform solely for its intended purpose. Users must not reverse-engineer, modify, copy, or
        attempt to bypass any security measures within our platform.
      </>
    ),
  },
  {
    id: 8,
    type: "section",
    sectionId: 7,
    subSectionId: 0,
    header: "User Responsibilities",
    content: (
      <>
        As a user of our Service, you must:
        <br />
        • Obtain explicit written consent before managing any social media account
        <br />
        • Comply with all applicable laws and platform Terms of Service
        <br />
        • Maintain accurate account information and appropriate security measures
        <br />
        • Review and approve all content before publication
        <br />
        • Respect platform rate limits and usage restrictions
        <br />• Properly attribute content sources as required
      </>
    ),
  },
  {
    id: 9,
    type: "section",
    sectionId: 8,
    subSectionId: 0,
    header: "Prohibited Activities",
    content: (
      <>
        You must not use our Service to:
        <br />
        • Violate any social media platform&apos;s Terms of Service or Developer Policies
        <br />
        • Engage in spam, bulk actions, or platform manipulation
        <br />
        • Create fake engagement or violate platform authenticity rules
        <br />
        • Access or store social media passwords directly
        <br />
        • Circumvent platform restrictions or rate limits
        <br />
        • Sell or redistribute social media data or API access
        <br />
        • Conduct surveillance or intelligence gathering
        <br />• Monitor sensitive events or profile users based on sensitive information
      </>
    ),
  },
  {
    id: 10,
    type: "section",
    sectionId: 9,
    subSectionId: 0,
    header: "Termination and Suspension",
    content: (
      <>
        We maintain the right to suspend, terminate, or restrict your access to the Service for
        violations of these Terms or platform policies. Upon termination, all rights and licenses
        granted to you will cease, you must stop using the Service, and you remain liable for any
        outstanding charges. We will comply with all platform requirements for data deletion upon
        termination.
      </>
    ),
  },
  {
    id: 11,
    type: "section",
    sectionId: 10,
    subSectionId: 0,
    header: "Warranties and Disclaimers",
    content: (
      <>
        The Service is provided &quot;as is&quot; and &quot;as available&quot; without any
        guarantees regarding availability, accuracy, or fitness for purpose. We make no warranties
        about service reliability, data preservation, or platform policy compliance. Your use of the
        Service is at your own risk.
      </>
    ),
  },
  {
    id: 12,
    type: "section",
    sectionId: 11,
    subSectionId: 0,
    header: "Limitation of Liability",
    content: (
      <>
        To the maximum extent permitted by law, we disclaim liability for any indirect, incidental,
        or consequential damages, including lost profits, corrupted data, or business interruption.
        Our total liability for any claim shall not exceed the amount you paid us in the one (1)
        month preceding the claim.
      </>
    ),
  },
  {
    id: 13,
    type: "section",
    sectionId: 12,
    subSectionId: 0,
    header: "Indemnification",
    content: (
      <>
        You agree to indemnify, defend, and hold harmless HeySquib, its affiliates, officers,
        directors, employees, and agents from any claims, damages, losses, liabilities, costs, or
        expenses arising from your use of the Service, violation of these Terms, violation of
        platform policies, or infringement of third-party rights.
      </>
    ),
  },
  {
    id: 14,
    type: "section",
    sectionId: 13,
    subSectionId: 0,
    header: "Governing Law and Dispute Resolution",
    content: (
      <>
        These Terms are governed by the laws of the State of Indiana, USA. Disputes must first be
        resolved through informal negotiation. If informal resolution fails, disputes must be
        settled through binding arbitration conducted in Indiana under AAA rules. Users waive the
        right to participate in class-action lawsuits. Any dispute must be filed within six (6)
        months from the date of the event giving rise to the claim.
      </>
    ),
  },
  {
    id: 15,
    type: "section",
    sectionId: 14,
    subSectionId: 0,
    header: "Changes to the Terms",
    content: (
      <>
        We may modify these Terms at any time by posting updated versions on our website. Material
        changes will be communicated via email notification. Your continued use of the Service after
        such changes constitutes acceptance of the revised Terms.
      </>
    ),
  },
  {
    id: 16,
    type: "section",
    sectionId: 15,
    subSectionId: 0,
    header: "General Provisions",
    content: (
      <>
        These Terms represent the complete agreement between you and HeySquib regarding the Service.
        If any provision is found unenforceable, it will be removed while the remainder stays in
        effect. Our failure to enforce any right doesn&apos;t constitute a waiver.
      </>
    ),
  },
]

const TermsPage = () => {
  const [activeSection, setActiveSection] = useState<string>("0.0")
  const [highlightedSection, setHighlightedSection] = useState<string>("")

  // Debounce function to prevent too many state updates
  const debounce = (func: (...args: unknown[]) => void, delay: number) => {
    let timeout: NodeJS.Timeout
    return (...args: unknown[]) => {
      clearTimeout(timeout)
      timeout = setTimeout(() => func(...args), delay)
    }
  }

  const handleScroll = (sectionId: number, subSectionId: number) => {
    const section = `${sectionId}.${subSectionId}`
    setActiveSection(section)
    setHighlightedSection(section)

    // Smooth scroll to the section
    const element = document.getElementById(`section-${section}`)
    if (element) {
      element.scrollIntoView({ behavior: "smooth" })
    }
  }

  useEffect(() => {
    // Helper function to find which section is currently in view
    const findVisibleSections = () => {
      const sections = content
        .map((item) => {
          const section = `${item.sectionId}.${item.subSectionId}`
          const element = document.getElementById(`section-content-${section}`)
          if (!element) return null

          const rect = element.getBoundingClientRect()
          // Adjust these values to better detect which section is in view
          const viewportHeight = window.innerHeight

          // Special case for introduction section (first section)
          if (item.sectionId === 0 && item.subSectionId === 0) {
            const scrollTop = window.scrollY || document.documentElement.scrollTop
            // If we're at the top of the page or close to it
            if (scrollTop < 200) {
              return { section, isVisible: true, top: 0 }
            }
          }

          const isVisible =
            rect.top >= -50 && // Slightly above the viewport
            rect.top <= viewportHeight / 3 // Top third of the viewport

          return { section, isVisible, top: rect.top }
        })
        .filter((item) => item !== null && item.isVisible)

      // Sort by closest to the top of the viewport
      sections.sort((a, b) => a!.top - b!.top)

      if (sections.length > 0 && sections[0]) {
        setActiveSection(sections[0].section)
      } else {
        // If no sections are visible and we're at the top, default to the first section
        const scrollTop = window.scrollY || document.documentElement.scrollTop
        if (scrollTop < 200) {
          setActiveSection("0.0")
        }
      }
    }

    const debouncedScroll = debounce(findVisibleSections, 50)

    // Initial check - run immediately and after a delay to ensure sections are detected
    findVisibleSections()
    setTimeout(findVisibleSections, 100)

    // Add scroll event listener
    window.addEventListener("scroll", debouncedScroll)

    return () => {
      window.removeEventListener("scroll", debouncedScroll)
    }
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-6 px-4 pt-16 pb-20 lg:pt-24">
      <div className="flex flex-col gap-3">
        <h1 className="text-foreground text-3xl font-medium">Terms of Service</h1>
        <p className="text-muted-foreground text-sm">Last updated: March 20, 2025</p>
        <p className="text-muted-foreground text-sm">Version 1.0.0</p>
      </div>

      <div className="flex flex-row gap-8">
        <div className="relative hidden w-1/4 flex-col lg:flex">
          <div className="sticky top-0 left-0 -mt-32 flex h-fit w-full flex-col gap-4 pt-32">
            <div className="flex flex-row">
              <div className="bg-border h-full w-px" />
              <ul className="-ml-[1px] flex flex-col gap-4">
                {content.map((item, index) => {
                  const section = `${item.sectionId}.${item.subSectionId}`

                  return (
                    <li
                      key={index}
                      className={`cursor-pointer border-l pl-4 text-sm ${
                        activeSection === section
                          ? "border-muted-foreground text-muted-foreground font-medium"
                          : "text-muted-foreground border-transparent"
                      }`}
                    >
                      <Link
                        href={`#section-${section}`}
                        onClick={() => handleScroll(item.sectionId, item.subSectionId)}
                      >
                        {item.header}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-col gap-4 lg:flex-1">
          {content.map((item, index) => {
            const section = `${item.sectionId}.${item.subSectionId}`

            return (
              <div
                key={index}
                className={`relative flex flex-col gap-2 ${
                  item.type === "section" && index > 0 ? "mt-3" : ""
                }`}
              >
                <div id={`section-${section}`} className="absolute -top-64 left-0" />
                <div id={`section-content-${section}`} className="h-fit w-fit">
                  <h2 className="text-foreground relative text-lg font-medium">
                    <motion.div
                      className={`bg-primary absolute top-0 left-0 h-full w-full`}
                      initial={{ opacity: 0 }}
                      animate={{
                        opacity: highlightedSection === section ? [0.2, 0] : 0,
                        width: highlightedSection === section ? ["100%", "0%"] : "0%",
                      }}
                      transition={{ duration: 0.5, delay: 1.5 }}
                    />
                    {item.type === "section" && item.sectionId > 0 && `${item.sectionId}. `}
                    {item.type === "sub-section" && `${item.sectionId}.${item.subSectionId} `}
                    {item.header}
                  </h2>
                </div>
                {item.content && (
                  <p className="text-foreground-secondary text-sm md:text-base">{item.content}</p>
                )}
              </div>
            )
          })}
          <div className="border-border bg-card mt-8 flex flex-col gap-2 rounded-lg border p-4 shadow-sm">
            <h2 className="text-foreground relative text-lg font-medium">Contact Us</h2>
            <p className="text-foreground-secondary text-sm md:text-base">
              For questions about these Terms, contact us at{" "}
              <span className="text-primary font-medium">info@heysquib.com</span>. Please include
              &quot;Terms of Service&quot; in your subject line for faster processing.
            </p>
            <div className="mt-4 flex flex-col gap-1">
              <p className="text-foreground text-sm font-medium md:text-base">HeySquib, Inc.</p>
              <p className="text-primary text-sm font-medium md:text-base">info@heysquib.com</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TermsPage
