"use client"

import React from "react"
import Link from "next/link"
import Image from "next/image"
import { Dock, DockIcon } from "./ui/dock"
import { motion } from "framer-motion"

const content = {
  main: [
    {
      label: "Features",
      href: "/#features",
    },
    {
      label: "About",
      href: "/#about",
    },
    {
      label: "Pricing",
      href: "/#pricing",
    },
    {
      label: "Contact Us",
      href: "/contact",
    },
  ],
  company: [
    {
      label: "Terms",
      href: "/terms",
    },
    {
      label: "Privacy",
      href: "/privacy",
    },
  ],
}

const socialIcons = [
  {
    src: "/branding/external/landing/team/x.svg",
    alt: "X",
    href: "https://x.com/heysquib",
  },
  {
    src: "/branding/external/landing/team/linkedin.svg",
    alt: "LinkedIn",
    href: "https://www.linkedin.com/company/heysquib",
  },
  {
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth="1.5"
        stroke="currentColor"
        className="h-full w-full"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"
        />
      </svg>
    ),
    alt: "Email",
    href: "mailto:founders@heysquib.com",
  },
]

const LandingFooter = () => {
  return (
    <div className="bg-background relative z-10 w-full border-t">
      <div id="resources" className="absolute -top-20 left-0 z-50 h-10 w-10" />
      <footer className="mx-auto flex w-full max-w-screen-xl flex-col gap-6 px-4 pt-12 pb-6">
        <div className="relative flex w-full flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-6">
            <Link href="/#hero">
              <Image
                src="/agent-logo.svg"
                alt="Logo"
                width={100}
                height={24}
                style={{ height: "auto" }}
                priority
              />
            </Link>
            <ul className="flex flex-col gap-4 sm:flex-row">
              {content.main.map((item, index) => (
                <li
                  className="text-foreground-secondary hover:text-foreground cursor-pointer text-base font-medium"
                  key={index}
                >
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>

            <div className="absolute right-0 -translate-y-1/2">
              <Dock
                direction="middle"
                iconMagnification={45}
                iconDistance={70}
                className="bg-background/10"
              >
                {socialIcons.map((icon, index) => (
                  <DockIcon
                    key={index}
                    size={48}
                    className="bg-secondary hover:bg-border rounded-lg"
                  >
                    <a
                      href={icon.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-full w-full items-center justify-center"
                    >
                      <motion.div
                        style={{ width: "100%", height: "100%" }}
                        className="flex items-center justify-center"
                      >
                        {icon.icon ? (
                          icon.icon
                        ) : (
                          <Image
                            src={icon.src}
                            alt={icon.alt}
                            width={24}
                            height={24}
                            className="h-full w-full object-contain"
                          />
                        )}
                      </motion.div>
                    </a>
                  </DockIcon>
                ))}
              </Dock>
            </div>
          </div>
        </div>
        <div className="bg-border mt-8 h-px w-full" />
        <div className="flex w-full flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-end">
          <p className="text-muted-foreground text-sm">
            © 2025 Agents by Squib is a product of HeySquib, Inc. All rights
            reserved.
          </p>
          <ul className="flex flex-row gap-4">
            {content.company.map((item, index) => (
              <li
                className="text-muted-foreground hover:text-foreground text-sm"
                key={index}
              >
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </div>
  )
}

export default LandingFooter
