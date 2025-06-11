"use client"

import React, { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import SquibIcon from "@/components/interface/squib-icon"
import { motion } from "framer-motion"
import { saveEmailCollectionData } from "@/fetches/landing/emailCollectionData"

const content = {
  navigation: [
    {
      label: "Features",
      href: "/#features",
    },
    {
      label: "About",
      href: "/#about",
    },
    {
      label: "Contact",
      href: "/contact",
    },
    {
      label: "Blog",
      href: "/blog",
    },
  ],
  social: [
    {
      label: "Twitter",
      href: "https://x.com/PersonaBySquib",
    },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/company/squiblabs",
    },
    {
      label: "Email",
      href: "mailto:founders@heysquib.com",
    },
  ],
  support: [
    {
      label: "Privacy Policy",
      href: "/privacy",
    },
    {
      label: "Terms of Service",
      href: "/terms",
    },
  ],
}

// Email validation function
const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// Move NewsletterSignup component outside to prevent re-creation on each render
const NewsletterSignup = ({
  className = "",
  email,
  setEmail,
  isSubmitted,
  isSubmitting,
  onSubmit,
}: {
  className?: string
  email: string
  setEmail: (email: string) => void
  isSubmitted: boolean
  isSubmitting: boolean
  onSubmit: (e: React.FormEvent) => Promise<void>
}) => {
  const [emailError, setEmailError] = useState("")

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEmail = e.target.value
    setEmail(newEmail)

    // Clear error when user starts typing
    if (emailError) {
      setEmailError("")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email.trim()) {
      setEmailError("Email is required")
      return
    }

    if (!isValidEmail(email)) {
      setEmailError("Please enter a valid email address")
      return
    }

    await onSubmit(e)
  }

  return (
    <div className={className}>
      <h4 className="text-foreground mb-4 text-sm font-semibold">
        Subscribe to our newsletter
      </h4>
      {isSubmitted ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-success-border bg-success-background flex items-center gap-2 rounded-lg border p-3"
        >
          <svg
            className="text-success h-4 w-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
          <p className="text-success text-xs font-medium">
            Thank you for subscribing!
          </p>
        </motion.div>
      ) : (
        <div className="space-y-2">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <div className="flex-1">
              <input
                type="email"
                value={email}
                onChange={handleEmailChange}
                placeholder="Enter your email"
                className={`bg-background border-border focus:border-primary focus:ring-primary/20 placeholder:text-muted-foreground w-full rounded-md border px-3 py-2 text-sm transition-colors focus:ring-2 focus:outline-none ${
                  emailError
                    ? "border-destructive focus:border-destructive focus:ring-destructive/20"
                    : ""
                }`}
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-primary cursor-pointer hover:bg-primary/90 text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? "..." : "Subscribe"}
            </button>
          </form>
          {emailError && (
            <p className="text-destructive text-xs">{emailError}</p>
          )}
        </div>
      )}
    </div>
  )
}

const LandingFooter = () => {
  const [email, setEmail] = useState("")
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email || isSubmitting) return

    setIsSubmitting(true)

    try {
      await saveEmailCollectionData({ email })
      setIsSubmitted(true)
      setEmail("") // Clear email after successful submission
    } catch (error) {
      console.error("Failed to submit email", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const NewsletterSignup = ({ className = "" }: { className?: string }) => (
    <div className={className}>
      <h4 className="text-foreground mb-4 text-sm font-semibold">
        Subscribe to our newsletter
      </h4>
      {isSubmitted ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 rounded-lg border border-green-500/20 bg-green-500/10 p-3"
        >
          <svg
            className="h-4 w-4 text-green-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
          <p className="text-xs font-medium text-green-500">
            Thank you for subscribing!
          </p>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter email"
            required
            className="bg-background border-border focus:border-primary focus:ring-primary/20 placeholder:text-muted-foreground flex-1 rounded-md border px-3 py-2 text-sm transition-colors focus:ring-2 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting ? "..." : "Subscribe"}
          </button>
        </form>
      )}
    </div>
  )

  return (
    <div className="bg-background relative z-10 w-full border-t">
      <div id="resources" className="absolute -top-20 left-0 z-50 h-10 w-10" />
      <footer className="mx-auto w-full max-w-screen-xl px-4 pt-16 pb-8">
        {/* Main footer content */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-5 lg:gap-16">
          {/* Company Info - Left side */}
          <div className="lg:col-span-2">
            <div className="mb-8">
              <Link href="/#hero">
                <SquibIcon className="w-25" />
              </Link>
            </div>

            {/* Company Contact Info */}
            <div className="mb-8 space-y-4">
              <div className="flex items-center gap-3">
                <svg
                  className="text-muted-foreground h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <p className="text-muted-foreground text-sm">New York, NY</p>
              </div>

              <div className="flex items-center gap-3">
                <svg
                  className="text-muted-foreground h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
                <a
                  href="mailto:founders@heysquib.com"
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  founders@heysquib.com
                </a>
              </div>
            </div>

            {/* Newsletter Signup - Hidden on small screens, shown on lg+ */}
            <NewsletterSignup
              className="hidden lg:block"
              email={email}
              setEmail={setEmail}
              isSubmitted={isSubmitted}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
            />
          </div>

          {/* Navigation Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-3">
            {/* Navigation Column */}
            <div>
              <h4 className="text-foreground mb-6 text-sm font-semibold">
                Navigation
              </h4>
              <ul className="space-y-4">
                {content.navigation.map((item, index) => (
                  <li key={index}>
                    <Link
                      href={item.href}
                      className="text-muted-foreground hover:text-foreground text-sm transition-colors duration-200"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Social Column */}
            <div>
              <h4 className="text-foreground mb-6 text-sm font-semibold">
                Connect
              </h4>
              <ul className="space-y-4">
                {content.social.map((item, index) => (
                  <li key={index}>
                    <a
                      href={item.href}
                      target={
                        item.href.startsWith("http") ? "_blank" : undefined
                      }
                      rel={
                        item.href.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      className="text-muted-foreground hover:text-foreground text-sm transition-colors duration-200"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Support Column */}
            <div>
              <h4 className="text-foreground mb-6 text-sm font-semibold">
                Support
              </h4>
              <ul className="space-y-4">
                {content.support.map((item, index) => (
                  <li key={index}>
                    <Link
                      href={item.href}
                      className="text-muted-foreground hover:text-foreground text-sm transition-colors duration-200"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Newsletter Signup - Shown on small screens only */}
        <NewsletterSignup
          className="mt-12 lg:hidden"
          email={email}
          setEmail={setEmail}
          isSubmitted={isSubmitted}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmit}
        />

        {/* Bottom section with copyright */}
        <div className="bg-border mt-12 h-px w-full" />
        <div className="mt-8 flex w-full flex-col items-center justify-center sm:flex-row sm:justify-between">
          <p className="text-muted-foreground text-center text-sm">
            Copyright © 2025 HeySquib, Inc. All Rights Reserved
          </p>
        </div>
      </footer>
    </div>
  )
}

export default LandingFooter
