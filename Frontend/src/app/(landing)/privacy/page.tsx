"use client"

import { motion } from "motion/react"
import Link from "next/link"
import React, { useState, useEffect } from "react"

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
        HeySquib, Inc. ("HeySquib," "we," "us," or "our") values the privacy of
        its users and is committed to protecting the information we collect.
        This Privacy Policy outlines the types of information we gather, how we
        use it, the circumstances under which we may share it, and the rights of
        users regarding their personal data. By using HeySquib's services, you
        consent to the data practices described in this policy. Our service is
        strictly intended for users located within the United States, and we do
        not allow international users to access or utilize our platform.
        Continued use of our services following any updates constitutes
        acceptance of the revised policy.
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
        The Service is only available to individuals who are 18 years of age or
        older. If you are under 18, you may not use the Service or provide any
        information to us. Age restrictions ensure compliance with legal
        requirements and industry best practices. If we become aware that a
        minor has provided personal data, we will take immediate steps to delete
        such information to protect their privacy.
      </>
    ),
  },
  {
    id: 3,
    type: "section",
    sectionId: 2,
    subSectionId: 0,
    header: "Information We Collect and How We Use It",
    content: (
      <>
        HeySquib collects personal data, including but not limited to names,
        email addresses, and phone numbers provided during account registration
        or user input. Additionally, Stripe, our payment processor, collects
        payment details, but we do not store or have direct access to
        users&apos; financial records or credit card information. We may also
        collect non-personal data such as IP addresses, device information, and
        location data, which is used for internal business processes, improving
        our services, and analytics. While we do not collect biometric or other
        sensitive data, we reserve the right to use the information we gather in
        accordance with our operational needs. All data collected is subject to
        the terms of this Privacy Policy and applicable U.S. laws. We obtain
        user data through various methods, including account registration,
        direct user input, and interactions with our services. Additionally, we
        utilize cookies and third-party integrations to enhance functionality
        and provide a seamless user experience. Some data may be gathered
        automatically through tracking technologies when users navigate our
        platform. By using our services, users consent to the collection of this
        information, which allows us to optimize platform performance, ensure
        security, and offer personalized experiences. Users have the ability to
        manage cookie preferences, as described in Section 8 of this policy.
        HeySquib uses collected data for several purposes, including
        authentication, service improvement, marketing, and analytics. User data
        helps us enhance platform performance, troubleshoot technical issues,
        and refine our AI-powered functionalities. We may also use anonymized or
        aggregated data for internal research and business strategy development.
        In some cases, we utilize collected data for marketing purposes, such as
        promotional emails and targeted advertisements, but users have the
        option to opt out of marketing communications. All data usage aligns
        with our commitment to providing secure, efficient, and high-quality
        services to our users.
      </>
    ),
  },
  {
    id: 4,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 1,
    header: "Data Sharing and Third-Party Services",
    content: (
      <>
        HeySquib does not sell user data to third parties. However, we may share
        anonymized user data with Google Analytics and other analytical service
        providers to monitor platform performance and improve user experience.
        These third-party services help us understand usage trends, optimize our
        services, and enhance security. While we maintain strict policies on
        data privacy, certain operational necessities may require the sharing of
        specific information with trusted service providers, such as cloud
        hosting services and fraud prevention tools. All shared data is handled
        with the utmost security and in compliance with applicable regulations.
      </>
    ),
  },
  {
    id: 5,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 2,
    header: "Data Storage and Security",
    content: (
      <>
        User data collected by HeySquib is stored on servers located in the
        United States. We implement industry-standard security measures,
        including encryption, access controls, and regular audits, to safeguard
        stored data. Despite our best efforts, no security system is
        impenetrable, and we cannot guarantee absolute protection against data
        breaches or unauthorized access. Users are responsible for safeguarding
        their login credentials and notifying us immediately if they suspect any
        unauthorized activity on their accounts. Further details regarding
        security measures can be found in our Terms of Service.
      </>
    ),
  },
  {
    id: 6,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 3,
    header: "User Rights and Data Requests",
    content: (
      <>
        Users have the right to access, correct, delete, or export their
        personal data upon request. Additionally, users may request the removal
        of their data from our systems by contacting us via email. While we
        strive to accommodate user requests, certain legal or operational
        obligations may require us to retain specific data for a defined period.
        Users also have the ability to opt out of AI training or data sharing
        for marketing purposes. To submit a data-related request, users must
        contact our support team at info@heysquib.com, and requests will be
        processed in a timely manner.
      </>
    ),
  },
  {
    id: 7,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 4,
    header: "Compliance with U.S. Laws",
    content: (
      <>
        HeySquib exclusively serves users located within the United States and
        is governed by U.S. federal and Indiana state laws. We do not comply
        with international privacy regulations such as the General Data
        Protection Regulation (GDPR) or the California Consumer Privacy Act
        (CCPA). Users acknowledge that their data is subject only to U.S.
        privacy laws and waive any claims related to non-compliance with foreign
        regulations. If legal or regulatory changes necessitate adjustments to
        our data policies, we reserve the right to modify our privacy practices
        accordingly.
      </>
    ),
  },
  {
    id: 8,
    type: "section",
    sectionId: 3,
    subSectionId: 0,
    header: "Cookies and Tracking Technologies",
    content: (
      <>
        HeySquib reserves the right to use cookies and other tracking
        technologies as deemed necessary for platform functionality, performance
        monitoring, and service improvements. These technologies help us analyze
        usage patterns, detect security threats, and enhance user experience.
        Users have the ability to manage their cookie preferences through their
        browser settings, and some features may be disabled if tracking
        technologies are restricted. By using our services, users consent to the
        use of these technologies in accordance with this Privacy Policy.
      </>
    ),
  },
  {
    id: 9,
    type: "section",
    sectionId: 4,
    subSectionId: 0,
    header: "Payment Processing and Financial Transactions",
    content: (
      <>
        HeySquib utilizes Stripe as its third-party payment processor for
        handling transactions securely. While Stripe collects and processes
        payment details, HeySquib does not store or have direct access to users'
        financial information. All payment-related inquiries and disputes should
        be directed to Stripe's support team, as their policies govern
        transaction security and compliance. We are not responsible for
        unauthorized transactions, chargebacks, or errors occurring within
        Stripe's payment system.
      </>
    ),
  },
  {
    id: 10,
    type: "section",
    sectionId: 5,
    subSectionId: 0,
    header: "Policy Updates and Notifications",
    content: (
      <>
        HeySquib may update this Privacy Policy from time to time to reflect
        changes in business operations, legal requirements, or industry
        standards. Users will be notified of significant changes via email, and
        continued use of our services after an update constitutes acceptance of
        the revised policy. Significant changes include modifications to
        customer data storage or similar matters. Users are encouraged to review
        this policy periodically to stay informed about our data practices. If
        users have any questions or concerns regarding policy changes, they may
        contact our support team for further clarification.
      </>
    ),
  },
  {
    id: 11,
    type: "section",
    sectionId: 6,
    subSectionId: 0,
    header: "U.S. Privacy Rights",
    content: (
      <>
        As a U.S.-based service, we comply with applicable federal and state
        privacy laws. California residents may have additional rights under the
        CCPA. These rights include access to personal data, deletion requests,
        and the ability to opt out of certain data-sharing practices. Compliance
        with privacy laws ensures a secure and fair experience for all users.
      </>
    ),
  },
]

const PrivacyPage = () => {
  const [activeSection, setActiveSection] = useState<string>("0.0")
  const [highlightedSection, setHighlightedSection] = useState<string>("")

  useEffect(() => {
    // Create an Intersection Observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Extract section ID from the element's ID (remove 'section-' prefix)
            const sectionId = entry.target.id.replace("section-", "")
            setActiveSection(sectionId)
          }
        })
      },
      {
        rootMargin: "-20% 0px -60% 0px",
        threshold: 0,
      }
    )

    // Observe all section elements
    document.querySelectorAll('[id^="section-"]').forEach((section) => {
      observer.observe(section)
    })

    // Cleanup observer on component unmount
    return () => observer.disconnect()
  }, [])

  const handleScroll = (sectionId: number, subSectionId: number) => {
    const section = `${sectionId}.${subSectionId}`
    setActiveSection(section)
    setHighlightedSection(section)
  }

  return (
    <div className="flex flex-col gap-10 pt-24 lg:pt-36 pb-24 w-full max-w-screen-xl mx-auto px-4">
      <div className="flex flex-col gap-4">
        <h1 className="text-3xl font-medium text-gray-950">Privacy Policy</h1>
        <p className="text-sm text-gray-500">Last updated: February 11, 2025</p>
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
        <div className="w-full lg:flex-1 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-sm text-gray-800">
              THE SERVICES ARE NOT A PRODUCT OR SERVICE OF LINKEDIN, TWITTER,
              FACEBOOK, INSTAGRAM, OR ANY OTHER SOCIAL MEDIA PLATFORM. NONE OF
              THESE PLATFORMS ENDORSE THE USE OF, NOR DO THEY HAVE ANY
              AFFILIATION WITH, HEYSQUIB OR ITS SERVICES. THE USE OF
              HEYSQUIB&apos;S SERVICES ON THESE PLATFORMS MAY NOT COMPLY WITH
              THEIR RESPECTIVE USER AGREEMENTS, COMMUNITY POLICIES, OR OTHER
              APPLICABLE AGREEMENTS OR POLICIES, AND MAY LEAD TO THE RESTRICTION
              OR BANNING OF YOUR ACCOUNT AND/OR OTHER CONSEQUENCES. YOU
              UNDERSTAND THAT YOUR USE OF THE SERVICES IS AT YOUR OWN DISCRETION
              AND RISK.
            </p>
            <p className="text-sm text-gray-800">
              THE SERVICES ARE NOT INTENDED FOR USERS WHO RESIDE OR ARE LOCATED
              OUTSIDE OF THE UNITED STATES OF AMERICA. IF YOU RESIDE OR ARE
              LOCATED OUTSIDE OF THE UNITED STATES OF AMERICA, YOU SHALL NOT
              ACCESS OR USE THE SERVICES.
            </p>
            <p className="text-sm text-gray-800">
              Various trademarks held by their respective owners. HeySquib, Inc.
              is not endorsed by any social media platform and is not affiliated
              with any social media platform.
            </p>
          </div>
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
                  <h2
                    className={`font-medium text-gray-950 relative ${
                      item.type === "section" ? "text-xl" : "text-lg"
                    }`}
                  >
                    <motion.div
                      className={`absolute top-0 left-0 w-full h-full bg-[#9153C5]`}
                      initial={{ opacity: 0 }}
                      animate={{
                        opacity: highlightedSection === section ? [0.2, 0] : 0,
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
                <p className="text-sm md:text-base text-gray-800">
                  {item.content}
                </p>
              </div>
            )
          })}
          <div className="flex flex-col gap-2 mt-8 p-4 border border-gray-200 rounded-lg bg-white shadow-sm">
            <h2 className="text-lg font-medium text-gray-950 relative">
              Contact Us
            </h2>
            <p className="text-sm md:text-base text-gray-800">
              For privacy-related questions or to exercise your rights, you can
              reach us at{" "}
              <span className="text-black font-medium">info@heysquib.com</span>.
              Please include &quot;Privacy Policy&quot; in your subject line for
              faster processing. Our team is dedicated to addressing your
              concerns and ensuring transparency in data management.
            </p>
            <div className="flex flex-col gap-1 mt-4">
              <p className="text-sm md:text-base text-gray-900 font-medium">
                HeySquib, Inc.
              </p>
              <p className="text-sm md:text-base text-black font-medium">
                info@heysquib.com
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
export default PrivacyPage
