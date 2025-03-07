import {
  ArrowRightIcon,
  RocketLaunchIcon,
  UsersIcon,
} from "@heroicons/react/24/outline"
import Image from "next/image"
import React from "react"

const options: {
  icon: React.ElementType
  title: string
  description: string
  href: string
}[] = [
  {
    icon: UsersIcon,
    title: "Hire an Agent Expert",
    description:
      "We help select teams build and scale enterprise-grade agents.",
    href: "/",
  },
  {
    icon: RocketLaunchIcon,
    title: "Scale to Enterprise",
    description: "Deploying your agents to production? We're here to help.",
    href: "/",
  },
]

const action: {
  title: string
  buttonContent: string
  href: string
}[] = [
  {
    title: "The future is High Agency. Are you ready to build it?",
    buttonContent: "Get Started",
    href: "/",
  },
]

const SectionHelp = () => {
  return (
    <div className="flex flex-col gap-12 items-center w-full max-w-screen-lg mx-auto px-4">
      <div className="flex flex-col gap-4 items-center">
        <h2 className="text-5xl font-normal max-w-2xl text-center text-gray-900 tracking-tight">
          Need help building agents?
        </h2>
        <p className="text-md font-normal max-w-xl text-gray-600 text-center">
          We&apos;ve tested 400+ agents. We know which ones actually work.
        </p>
      </div>
      <div className="flex flex-row gap-4 w-full">
        {options.map((option, index) => (
          <div
            key={index}
            className="flex-1 flex flex-col gap-10 bg-white border border-gray-100 rounded-lg p-6 shadow-[0_1px_10px_rgba(0,0,0,0.1),_inset_0_-2px_1px_rgba(0,0,0,0.2),_inset_0_2px_1px_rgba(255,255,255,0.2)]"
          >
            {React.createElement(option.icon, {
              className: "w-6 h-6 stroke-[1.5] text-purple-700",
            })}
            <div className="flex flex-col gap-2">
              <h6 className="text-md font-medium text-gray-950">
                {option.title}
              </h6>
              <p className="text-md text-gray-600 pr-48">
                {option.description}
              </p>
            </div>
            <div className="flex flex-row justify-end">
              <ArrowRightIcon className="w-4 h-4 text-purple-700 stroke-[1.5]" />
            </div>
          </div>
        ))}
      </div>
      {action.map((item, index) => (
        <div
          className="shadow-[0_1px_10px_rgba(0,0,0,0.1),_inset_0_-2px_1px_rgba(0,0,0,0.2),_inset_0_2px_1px_rgba(255,255,255,0.2)] relative overflow-hidden flex flex-row gap-4 w-full bg-black rounded-lg p-6 py-36"
          key={index}
        >
          <div className="flex flex-col gap-6 w-96 z-10">
            <h4 className="text-white text-3xl font-semibold">{item.title}</h4>
            <button className="w-fit text-sm font-medium bg-purple-700 text-white px-3 py-[6px] rounded-md flex flex-row gap-2 items-center">
              {item.buttonContent}
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          </div>
          <div className="opacity-30 absolute h-[500px] w-[500px] overflow-hidden -left-[100px] -top-[50px] -rotate-12 border-[5px] border-black inline">
            <Image
              src="/branding/internal/agent-logo.png"
              alt="Logo"
              width={900}
              height={900}
              className="object-cover object-center"
            />
          </div>
          <div className="absolute -right-[10%] -bottom-[10%] w-[600px] h-fit overflow-hidden">
            <Image
              src="/branding/internal/landing/dashboard-preview.png"
              alt="Logo"
              width={2203}
              height={1407}
              className="object-contain object-left-top"
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export default SectionHelp
