"use client"

import { motion } from "motion/react"
import Link from "next/link"
import React, { useState } from "react"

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
        HeySquib, Inc. (&quot;we,&quot; &quot;us,&quot; &quot;our,&quot; or
        &quot;HeySquib&quot;) provides an ecosystem of AI agents for operations,
        including social media, interviews, data scraping, sales calls, and
        related services (collectively, the &quot;Service&quot;). These Terms of
        Service (&quot;Terms&quot;) govern your access to and use of our
        Service. By accessing or using the Service, you agree to be bound by
        these Terms and our Privacy Policy. The Service is not intended for
        users outside the United States of America, and you shall not access or
        use the Services if you reside or are located outside of the United
        States of America.
      </>
    ),
  },
  {
    id: 2,
    type: "section",
    sectionId: 1,
    subSectionId: 0,
    header: "Eligibility",
    content: (
      <>
        To use our Service, you must be at least 18 years of age, and by using
        the Service, you represent and warrant that you meet this requirement.
        If you&apos;re using the Service on behalf of an organization, you
        further represent and warrant that you have the authority to bind that
        organization to these Terms. We reserve the right to verify your
        eligibility at any time and may terminate your access if we determine
        you do not meet these requirements.
      </>
    ),
  },
  {
    id: 3,
    type: "section",
    sectionId: 2,
    subSectionId: 0,
    header: "Account Registration and Security",
    content: (
      <>
        Creating an account requires you to provide accurate, current, and
        complete information, which you must maintain and update as needed. You
        are solely responsible for maintaining the confidentiality of your
        account credentials, including using strong passwords and enabling
        two-factor authentication when available. All activities occurring under
        your account are your responsibility, and you must notify us immediately
        of any unauthorized use. We take security seriously but cannot guarantee
        absolute protection against unauthorized access.
      </>
    ),
  },
  {
    id: 4,
    type: "section",
    sectionId: 3,
    subSectionId: 0,
    header: "Prohibited Activities",
    content: (
      <>
        Users of our Service must adhere to strict behavioral guidelines that
        prohibit illegal activities, unauthorized communications, and actions
        that may result in account restrictions. We explicitly forbid exceeding
        rate limits, sharing API keys, unauthorized data collection, and the
        creation of automated systems without permission. The Service may not be
        used to violate intellectual property rights, distribute harmful code,
        engage in deception, harassment, or promote hate speech and
        discrimination.
      </>
    ),
  },
  {
    id: 5,
    type: "section",
    sectionId: 4,
    subSectionId: 0,
    header: "Payments and Billing",
    content: (
      <>
        Our payment processing is handled through Stripe with automated billing,
        and prices may change at any time without prior notice. You agree to
        provide valid payment information and pay all charges at the prices in
        effect when incurred, including applicable taxes. Late payments incur a
        50% daily fee until payment is received, and we reserve the right to
        suspend service access until all outstanding charges are paid. We
        maintain complete discretion to modify, suspend, or terminate any aspect
        of the Service at any time, without notice or compensation.
      </>
    ),
  },
  {
    id: 6,
    type: "section",
    sectionId: 5,
    subSectionId: 0,
    header: "Intellectual Property Rights",
    content: (
      <>
        All content, features, functionality, and data associated with the
        Service are the exclusive property of HeySquib and protected by
        intellectual property laws. This includes AI-generated outputs, software
        code, design elements, user data, usage patterns, and all other content
        generated through the Service. We reserve the right to use, analyze,
        modify, sell, license, or otherwise exploit any collected data in any
        way we see fit, though users may opt out of certain data usage practices
        by emailing{" "}
        <span className="text-[#9153C5] font-medium">info@heysquib.com</span>.
      </>
    ),
  },
  {
    id: 7,
    type: "section",
    sectionId: 6,
    subSectionId: 0,
    header: "User Content and Data Rights",
    content: (
      <>
        While you retain ownership of content you provide to the Service, you
        grant us a worldwide, royalty-free license to use, copy, modify,
        distribute, and display such content for Service operation. This
        includes the right to use anonymized data and interactions to improve
        our AI systems and Service functionality. We may utilize this data for
        research, development, and service enhancement purposes without
        additional compensation or notification.
      </>
    ),
  },
  {
    id: 8,
    type: "section",
    sectionId: 7,
    subSectionId: 0,
    header: "Privacy and Data Protection",
    content: (
      <>
        Your use of the Service is governed by our Privacy Policy, which
        outlines our data collection, use, and sharing practices. By using the
        Service, you acknowledge and agree to the terms of our Privacy Policy.
        We implement reasonable security measures but cannot guarantee absolute
        protection of your information.
      </>
    ),
  },
  {
    id: 9,
    type: "section",
    sectionId: 8,
    subSectionId: 0,
    header: "User Responsibilities",
    content: (
      <>
        As a user of our Service, you bear the responsibility for complying with
        all applicable laws and regulations while ensuring your usage
        doesn&apos;t infringe upon third-party rights. You must maintain
        accurate account information and appropriate security measures,
        including regular data backups. It is your responsibility to understand
        and comply with the terms of service for any integrated platforms or
        services.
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
        We maintain the absolute right to suspend, terminate, or restrict your
        access to the Service, delete or remove your content, and take action
        against violations without notice or refund. Upon termination, all
        rights and licenses granted to you will cease, you must stop using the
        Service, and you remain liable for any outstanding charges. Certain
        provisions of these Terms will survive termination due to their nature.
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
        THE SERVICES ARE NOT A PRODUCT OR SERVICE OF ANY SOCIAL MEDIA PLATFORM,
        AND NONE OF THESE PLATFORMS ENDORSE OR ARE AFFILIATED WITH HEYSQUIB. The
        Service is provided &quot;as is&quot; and &quot;as available&quot;
        without any guarantees regarding availability, accuracy, or fitness for
        purpose. We make no warranties about service reliability, data
        preservation, or compliance with platform policies, and your use of the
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
        To the maximum extent permitted by law, we disclaim liability for any
        indirect, incidental, or consequential damages, including lost profits,
        corrupted data, or business interruption. Our total liability for any
        claim shall not exceed the amount you paid us in the one (1) month
        preceding the claim, regardless of the cause or theory of liability.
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
        You agree to protect, defend, and hold harmless HeySquib and its
        representatives from any claims, damages, losses, or expenses arising
        from your use of the Service, violation of these Terms, your content, or
        infringement of third-party rights. This indemnification obligation
        includes covering legal fees and expenses incurred in defending against
        such claims.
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
        These Terms are governed by Indiana law, and any disputes must be
        resolved through binding arbitration in Indiana. You agree to attempt
        informal resolution first, submit to individual arbitration, waive class
        action rights, and bring claims within one year. This dispute resolution
        framework provides a streamlined process for addressing any conflicts
        that may arise.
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
        We may modify these Terms at any time by posting updated versions on our
        website and updating the &quot;Last Updated&quot; date. Material changes
        will be communicated via email notification. Your continued use of the
        Service after such changes constitutes acceptance of the revised Terms.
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
        These Terms represent the complete agreement between you and HeySquib
        regarding the Service. If any provision is found unenforceable, it will
        be removed while the remainder stays in effect. Our failure to enforce
        any right doesn&apos;t constitute a waiver, and while you may not assign
        your rights without our consent, we may assign ours freely.
      </>
    ),
  },
]

const TermsPage = () => {
  const [activeSection, setActiveSection] = useState<string>("0.0")
  const [highlightedSection, setHighlightedSection] = useState<string>("")

  const handleScroll = (sectionId: number, subSectionId: number) => {
    const section = `${sectionId}.${subSectionId}`
    setActiveSection(section)
    setHighlightedSection(section)
  }

  return (
    <div className="pt-48 pb-24">
      <div className="flex flex-col gap-10 w-full max-w-screen-xl mx-auto px-4">
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-medium text-gray-950">
            Terms of Service
          </h1>
          <p className="text-sm text-gray-500">
            Last updated: February 11, 2025
          </p>
          <p className="text-sm text-gray-500">Version 1.0.0</p>
        </div>
        <div className="flex flex-row gap-8">
          <div className="hidden lg:flex w-1/4 relative flex-col">
            <div className="flex flex-col gap-4 top-0 left-0 w-full h-fit sticky pt-32 -mt-32">
              <div className="flex flex-row">
                <div className="w-px h-full bg-gray-200" />
                <ul className="flex flex-col gap-4 -ml-[1px]">
                  {content.map((item, index) => {
                    const section = `${item.sectionId}.${item.subSectionId}`

                    return (
                      <li
                        key={index}
                        className={`cursor-pointer border-l pl-4 text-sm ${
                          activeSection === section ? "border-gray-500" : ""
                        }`}
                      >
                        <Link
                          href={`#section-${section}`}
                          onClick={() =>
                            handleScroll(item.sectionId, item.subSectionId)
                          }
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
          <div className="flex-1 flex flex-col gap-4">
            {content.map((item, index) => {
              const section = `${item.sectionId}.${item.subSectionId}`

              return (
                <div
                  key={index}
                  className={`flex flex-col gap-2 relative ${
                    item.type === "section" && index > 0 ? "mt-3" : ""
                  }`}
                >
                  <div
                    id={`section-${section}`}
                    className="absolute -top-64 left-0"
                  />
                  <div className="w-fit h-fit">
                    <h2 className="text-lg font-medium text-gray-950 relative">
                      <motion.div
                        className={`absolute top-0 left-0 w-full h-full bg-[#9153C5]`}
                        initial={{ opacity: 0 }}
                        animate={{
                          opacity:
                            highlightedSection === section ? [0.2, 0] : 0,
                          width:
                            highlightedSection === section
                              ? ["100%", "0%"]
                              : "0%",
                        }}
                        transition={{ duration: 0.5, delay: 1.5 }}
                      />
                      {item.type === "section" &&
                        item.sectionId > 0 &&
                        `${item.sectionId}. `}
                      {item.type === "sub-section" &&
                        `${item.sectionId}.${item.subSectionId} `}
                      {item.header}
                    </h2>
                  </div>
                  {item.content && (
                    <p className="text-sm md:text-base text-gray-800">
                      {item.content}
                    </p>
                  )}
                </div>
              )
            })}
            <div className="flex flex-col gap-2 mt-8 p-4 border border-gray-200 rounded-lg bg-white shadow-sm">
              <h2 className="text-lg font-medium text-gray-950 relative">
                Contact Us
              </h2>
              <p className="text-sm md:text-base text-gray-800">
                For privacy-related questions or to exercise your rights, you
                can reach us at{" "}
                <span className="text-[#9153C5] font-medium">
                  info@heysquib.com
                </span>
                . Please include &quot;Terms of Service&quot; in your subject
                line for faster processing. Our team is dedicated to addressing
                your concerns and ensuring transparency in data management.
              </p>
              <div className="flex flex-col gap-1 mt-4">
                <p className="text-sm md:text-base text-gray-900 font-medium">
                  HeySquib, Inc.
                </p>
                <p className="text-sm md:text-base text-[#9153C5] font-medium">
                  info@heysquib.com
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TermsPage
