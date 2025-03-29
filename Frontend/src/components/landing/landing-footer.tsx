"use client"

import React from "react"
import Link from "next/link"
import Image from "next/image"
import { Dock, DockIcon } from "../magicui/dock"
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
        className="w-full h-full"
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
    <div className="bg-white w-full border-t border-gray-100 z-10 relative">
      <div id="resources" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <footer className="flex flex-col gap-6 max-w-screen-xl mx-auto w-full pb-6 pt-12 px-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 w-full relative">
          <div className="flex flex-col gap-6">
            <Link href="/#hero">
              <Image
                src="/agent-logo.svg"
                alt="Logo"
                width={100}
                height={24}
                priority
              />
            </Link>
            <ul className="flex flex-col sm:flex-row gap-4">
              {content.main.map((item, index) => (
                <li
                  className="cursor-pointer text-base font-medium text-gray-700 hover:text-gray-950"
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
                className="bg-white/10 dark:bg-black/10 border-gray-200"
              >
                {socialIcons.map((icon, index) => (
                  <DockIcon
                    key={index}
                    size={48}
                    className="bg-gray-100/80 hover:bg-gray-200/80 dark:bg-white/10 rounded-lg"
                  >
                    <a
                      href={icon.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full h-full flex items-center justify-center"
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
                            className="w-full h-full object-contain"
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
        <div className="h-px w-full bg-gray-200 mt-8" />
        <div className="flex flex-col-reverse gap-4 sm:flex-row justify-between items-start sm:items-end w-full">
          <p className="text-sm text-gray-700">
            © 2025 Agents by Squib is a product of HeySquib, Inc. All rights
            reserved.
          </p>
          <ul className="flex flex-row gap-4">
            {content.company.map((item, index) => (
              <li
                className="text-sm text-gray-600 hover:text-gray-950"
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
