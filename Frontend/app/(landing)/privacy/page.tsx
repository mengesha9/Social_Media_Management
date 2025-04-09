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
        HeySquib, Inc. (&quot;HeySquib,&quot; &quot;we,&quot; &quot;us,&quot; or
        &quot;our&quot;) values the privacy of its users and is committed to
        protecting the information we collect. This Privacy Policy outlines the
        types of information we gather, how we use it, the circumstances under
        which we may share it, and the rights of users regarding their personal
        data. By using HeySquib&apos;s services, you consent to the data
        practices described in this policy. Our service is strictly intended for
        users located within the United States, and we do not allow
        international users to access or utilize our platform. We reserve the
        right to modify this Privacy Policy at any time, and any changes will be
        communicated via email notification. Continued use of our services
        following any updates constitutes acceptance of the revised policy.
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
    header: "Information We Collect",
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
        the terms of this Privacy Policy and applicable U.S. laws.
      </>
    ),
  },
  {
    id: 4,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 1,
    header: "Information You Provide",
    content: (
      <>
        When you create an account or interact with our Service, we collect
        information such as your name, email address, phone number (if
        provided), billing information processed via Stripe, and any other
        contact details you choose to share. This data enables us to provide you
        with access to the Service, process transactions, and communicate with
        you effectively. Additionally, we may collect any content you provide,
        including communications and feedback, to enhance your user experience
        and improve our offerings.
      </>
    ),
  },
  {
    id: 5,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 2,
    header: "Information Collected Through AI Operations",
    content: (
      <>
        Our AI agents collect and process various types of data, including
        social media posts and comments, direct messages, images and videos,
        follower and following lists, and profile information. This data allows
        our AI models to operate efficiently, offering enhanced automation
        features that streamline your workflow. You have control over the
        platforms and integrations you enable, and we ensure that collected data
        is used in compliance with our Privacy Policy and applicable laws.
      </>
    ),
  },
  {
    id: 6,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 3,
    header: "Information We Collect Automatically",
    content: (
      <>
        We automatically collect certain information about your usage of the
        Service, including pages viewed, features used, time spent on the
        platform, and interaction patterns. Additionally, we gather
        device-related data such as IP address, browser type and version,
        operating system, device identifiers, and mobile network information. We
        also use Google Analytics to track usage patterns, traffic sources, user
        behavior metrics, and geographic locations based on IP addresses. This
        information helps us improve the Service and tailor our offerings to
        better meet user needs.
      </>
    ),
  },
  {
    id: 7,
    type: "sub-section",
    sectionId: 2,
    subSectionId: 4,
    header: "Cookies and Tracking Technologies",
    content: (
      <>
        We use cookies and similar tracking technologies to maintain your
        session, remember your preferences, analyze usage patterns, and improve
        our Service. These technologies help enhance your experience by enabling
        personalized interactions and seamless navigation. While you can control
        your cookie settings through your browser, disabling them may limit some
        features and impact Service functionality. Our use of cookies aligns
        with industry standards to ensure efficient and secure user experiences.
      </>
    ),
  },
  {
    id: 8,
    type: "section",
    sectionId: 3,
    subSectionId: 0,
    header: "How We Use Your Information",
    content: (
      <>
        We use the information collected to provide and maintain the Service,
        process transactions through Stripe, authenticate users, and ensure
        security. Additionally, we use this data to offer customer support, send
        important service updates, and analyze usage patterns to enhance
        performance. Fraud detection and compliance with legal obligations are
        also key priorities, and our data processing practices align with these
        objectives. By collecting and analyzing information, we continuously
        work to improve user experience and maintain a secure, efficient
        platform.
      </>
    ),
  },
  {
    id: 9,
    type: "section",
    sectionId: 4,
    subSectionId: 0,
    header: "How We Share Your Information",
    content: null,
  },
  {
    id: 10,
    type: "sub-section",
    sectionId: 4,
    subSectionId: 1,
    header: "Service Providers",
    content: (
      <>
        We may share information with third-party service providers, including
        Stripe for payment processing, Google Analytics for usage analysis, and
        cloud service providers for hosting. These partnerships allow us to
        maintain and improve our Service, ensuring reliability and security for
        our users. Each service provider adheres to strict security and privacy
        standards, and we only share the necessary information required to
        fulfill their functions.
      </>
    ),
  },
  {
    id: 11,
    type: "sub-section",
    sectionId: 4,
    subSectionId: 2,
    header: "AI-Collected Data",
    content: (
      <>
        By using the Service, you expressly acknowledge and consent to the
        collection, processing, and potential sharing of data gathered by our AI
        agents, including but not limited to social media content, direct
        messages, images, videos, and other publicly accessible or authorized
        content from connected platforms. Such data may be used to improve AI
        model performance, provide analytics, and facilitate integrations with
        third-party platforms as necessary to fulfill contractual obligations.
        HeySquib does not sell personally identifiable information; however, we
        may share aggregated, anonymized, or derived data with affiliated
        partners, service providers, or as required by law. If you do not
        consent to this data collection, you must refrain from using the Service
        or disable specific integrations through your account settings.
      </>
    ),
  },
  {
    id: 12,
    type: "sub-section",
    sectionId: 4,
    subSectionId: 3,
    header: "Other Sharing",
    content: (
      <>
        We may share information in response to legal requests, to protect our
        rights or property, and during corporate transactions such as mergers or
        acquisitions. Additionally, information may be shared with your explicit
        consent when necessary for service delivery or compliance with
        regulatory requirements. We prioritize user privacy and limit data
        sharing to circumstances where it is legally required or essential for
        business operations.
      </>
    ),
  },
  {
    id: 13,
    type: "section",
    sectionId: 5,
    subSectionId: 0,
    header: "Data Security",
    content: (
      <>
        We implement industry-standard security measures to protect your
        information against unauthorized access, alteration, disclosure, or
        destruction. However, no method of transmission over the internet is
        100% secure, and we cannot guarantee absolute security. Users are
        encouraged to use strong passwords and practice safe browsing habits to
        further enhance security. Our commitment to security includes regular
        system updates, encryption protocols, and access controls.
      </>
    ),
  },
  {
    id: 14,
    type: "section",
    sectionId: 6,
    subSectionId: 0,
    header: "Data Retention",
    content: (
      <>
        We retain your information for as long as necessary to provide the
        Service and comply with legal obligations. When you delete your account,
        we remove your personal data from active databases, though some
        information may remain in backups or records. Data retention policies
        are designed to balance operational requirements with privacy
        considerations. Backup data is eventually purged in accordance with
        security best practices.
      </>
    ),
  },
  {
    id: 15,
    type: "section",
    sectionId: 7,
    subSectionId: 0,
    header: "Your Rights and Choices",
    content: null,
  },
  {
    id: 16,
    type: "sub-section",
    sectionId: 7,
    subSectionId: 1,
    header: "Access and Control",
    content: (
      <>
        You have the right to access your account information, request a data
        export by emailing{" "}
        <span className="text-primary font-medium">info@heysquib.com</span>,
        request account deletion, and opt out of promotional communications. We
        provide users with control over their personal data to ensure
        transparency and compliance with privacy laws. These options allow you
        to manage your data preferences effectively.
      </>
    ),
  },
  {
    id: 17,
    type: "sub-section",
    sectionId: 7,
    subSectionId: 2,
    header: "Response Time",
    content: (
      <>
        We typically respond to user requests within 14 business days. Our team
        is committed to addressing inquiries in a timely and efficient manner.
        If additional processing time is required, we will inform you
        accordingly.
      </>
    ),
  },
  {
    id: 18,
    type: "sub-section",
    sectionId: 7,
    subSectionId: 3,
    header: "Account Deletion",
    content: (
      <>
        You may request complete account deletion by contacting{" "}
        <span className="text-primary font-medium">info@heysquib.com</span>.
        This process ensures that your personal data is removed from active
        systems and inaccessible for future use. While some records may remain
        for compliance purposes, they are securely stored and protected from
        unauthorized access.
      </>
    ),
  },
  {
    id: 19,
    type: "section",
    sectionId: 8,
    subSectionId: 0,
    header: "Changes to this Privacy Policy",
    content: (
      <>
        We may update this Privacy Policy periodically to reflect changes in
        legal requirements or business practices. If material changes occur, we
        will notify you by posting the updated Policy on our website and
        updating the &quot;Last Updated&quot; date. Continued use of the Service
        after changes take effect constitutes acceptance of the revised Policy.
        We encourage users to review this document regularly to stay informed.
      </>
    ),
  },
  {
    id: 20,
    type: "section",
    sectionId: 9,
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
            const scrollTop =
              window.scrollY || document.documentElement.scrollTop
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
        <h1 className="text-foreground text-3xl font-medium">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm">
          Last updated: March 20, 2025
        </p>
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
        <div className="flex w-full flex-col gap-4 lg:flex-1">
          <div className="flex flex-col gap-2">
            <p className="text-foreground-secondary text-sm">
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
            <p className="text-foreground-secondary text-sm">
              THE SERVICES ARE NOT INTENDED FOR USERS WHO RESIDE OR ARE LOCATED
              OUTSIDE OF THE UNITED STATES OF AMERICA. IF YOU RESIDE OR ARE
              LOCATED OUTSIDE OF THE UNITED STATES OF AMERICA, YOU SHALL NOT
              ACCESS OR USE THE SERVICES.
            </p>
            <p className="text-foreground-secondary text-sm">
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
                className={`relative flex flex-col gap-2 ${
                  item.type === "section" && index > 0 ? "mt-3" : ""
                }`}
              >
                <div
                  id={`section-${section}`}
                  className="absolute -top-64 left-0"
                />
                <div id={`section-content-${section}`} className="h-fit w-fit">
                  <h2
                    className={`text-foreground relative font-medium ${
                      item.type === "section" ? "text-xl" : "text-lg"
                    }`}
                  >
                    <motion.div
                      className={`bg-primary absolute top-0 left-0 h-full w-full`}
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
                <p className="text-foreground-secondary text-sm md:text-base">
                  {item.content}
                </p>
              </div>
            )
          })}
          <div className="border-border bg-background mt-8 flex flex-col gap-2 rounded-lg border p-4 shadow-sm">
            <h2 className="text-foreground relative text-lg font-medium">
              Contact Us
            </h2>
            <p className="text-foreground-secondary text-sm md:text-base">
              For privacy-related questions or to exercise your rights, you can
              reach us at{" "}
              <span className="text-primary font-medium">
                info@heysquib.com
              </span>
              . Please include &quot;Privacy Policy&quot; in your subject line
              for faster processing. Our team is dedicated to addressing your
              concerns and ensuring transparency in data management.
            </p>
            <div className="mt-4 flex flex-col gap-1">
              <p className="text-foreground text-sm font-medium md:text-base">
                HeySquib, Inc.
              </p>
              <p className="text-primary text-sm font-medium md:text-base">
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
