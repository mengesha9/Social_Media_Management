import React from "react"
import Link from "next/link"
import Logo from "../interface/logo/logo"
import Newsletter from "@/features/landing/components/newsletter"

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
      label: "Docs",
      href: "/docs/get-started",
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

const LandingFooter = () => {
  return (
    <div className="bg-white w-full border-t border-gray-100 z-10 relative">
      <div id="resources" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <footer className="flex flex-col gap-6 max-w-screen-xl mx-auto w-full px-4 pb-6 pt-12">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
          <div className="flex flex-col gap-6 w-full">
            <div className="flex flex-row gap-4 w-fit">
              <Link href="/#hero">
                <Logo />
              </Link>
            </div>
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
          </div>
          <div className="block sm:hidden h-px w-full bg-gray-200 mt-2" />
          <Newsletter />
        </div>
        <div className="h-px w-full bg-gray-200 mt-2 sm:mt-8" />
        <div className="flex flex-col-reverse gap-4 sm:flex-row justify-between items-start sm:items-end w-full">
          <p className="text-sm text-gray-700">
            © 2025 Agents by Squib. All rights reserved.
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
