"use client"

import React from "react"
import { cn } from "@/utils/ui/utils"
import {
  UserIcon,
  IdentificationIcon,
  CheckIcon,
  LinkIcon,
  EnvelopeIcon,
  DevicePhoneMobileIcon,
  HeartIcon,
  XMarkIcon,
  ChatBubbleLeftIcon,
  MagnifyingGlassIcon,
  CircleStackIcon,
  ClockIcon,
} from "@heroicons/react/24/outline"

// Single person data for Camden Saylor's lead card
const person = {
  name: "Camden Saylor",
  title: "COO",
  image: "/branding/internal/landing/cam.jpeg",
  company: {
    name: "Neptune",
    logo: "/branding/internal/landing/neptune.jpeg",
    bgColor: "bg-gray-100",
  },
  demographics: {
    age: "22",
    gender: "Male",
    location: "Indianapolis, IN",
    background: "MBA, Indiana University",
  },
  contact: {
    email: "csaylor@neptune.com",
    linkedin: "linkedin.com/in/camdensaylor",
    phone: "(317) 555-7890",
  },
  workHistory: [
    {
      title: "COO",
      company: "Wealth House",
      period: "2024-Present",
    },
    {
      title: "Co-Founder",
      company: "Chiro Cloud RX",
      period: "2023-Present",
    },
  ],
  signals: [
    {
      text: "Highly active on Twitter",
      status: "green",
    },
    {
      text: "Interested in Real Estate",
      status: "green",
    },
    {
      text: "Follower of multiple competitors",
      status: "green",
    },
  ],
  likes: ["Simple solutions", "No-code tools", "Data-backed decisions"],
  dislikes: ["Bureaucracy", "Outdated technology", "Vague proposals"],
  hobbies: ["Golfing", "Podcasts", "Nichie coffee shops"],
  talkingStyle: "Concise, GenZ, Organic",
  dateAdded: "April 11th, 2025",
  matchPercentage: "96",
}

interface ContentSectionProps {
  className?: string
}

export function SectionContent({ className }: ContentSectionProps) {
  return (
    <div
      className={cn("relative z-10 w-full py-12 sm:py-16 md:py-24", className)}
    >
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Single Card Container */}
        <div className="relative mx-auto w-full max-w-2xl isolation-auto">
          <div className="m-2 w-full min-w-0">
            {/* Main profile container  */}
            <div className="h-[670px] w-full rounded-xl border bg-white/70 p-4 shadow-sm backdrop-blur-md sm:p-6 dark:bg-neutral-900/60">
              {/* Scrollable content */}
              <div className="h-full w-full overflow-y-auto">
                {/* Lead Header */}
                <div className="flex flex-col items-start gap-4 border-b pb-5 sm:flex-row sm:items-center">
                  <div className="size-16 flex-shrink-0 overflow-hidden rounded-full bg-neutral-100">
                    <img
                      src={person.image}
                      alt="Lead Profile"
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="flex-grow">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-xl font-bold text-neutral-900 dark:text-white">
                          {person.name}
                        </h3>
                        <p className="text-base text-neutral-600 dark:text-neutral-400">
                          {person.title}
                        </p>
                      </div>
                      <div className="flex items-center">
                        <div
                          className={`mr-2 size-6 rounded ${person.company.bgColor} p-1`}
                        >
                          <img
                            src={person.company.logo}
                            alt="Company logo"
                            className="size-full"
                          />
                        </div>
                        <span className="font-medium text-neutral-900 dark:text-white">
                          {person.company.name}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Demographics & Contact */}
                <div className="border-b py-3">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <UserIcon className="size-3.5 text-[#9153c5]" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          DEMOGRAPHICS
                        </h4>
                      </div>
                      <p className="text-sm">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Age:
                        </span>{" "}
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {person.demographics.age}
                        </span>
                      </p>
                      <p className="text-sm">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Gender:
                        </span>{" "}
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {person.demographics.gender}
                        </span>
                      </p>
                      <p className="text-sm">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Location:
                        </span>{" "}
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {person.demographics.location}
                        </span>
                      </p>
                      <p className="text-sm">
                        <span className="text-neutral-500 dark:text-neutral-400">
                          Background:
                        </span>{" "}
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {person.demographics.background}
                        </span>
                      </p>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <ChatBubbleLeftIcon className="size-3.5 text-[#9153c5]" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          CONTACT
                        </h4>
                      </div>
                      <div className="mb-1 flex items-center gap-2">
                        <EnvelopeIcon className="size-3.5 text-neutral-500" />
                        <span className="max-w-[200px] truncate text-sm text-neutral-700 dark:text-neutral-300">
                          {person.contact.email}
                        </span>
                      </div>
                      <div className="mb-1 flex items-center gap-2">
                        <LinkIcon className="size-3.5 text-neutral-500" />
                        <span className="max-w-[200px] truncate text-sm text-neutral-700 dark:text-neutral-300">
                          {person.contact.linkedin}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <DevicePhoneMobileIcon className="size-3.5 text-neutral-500" />
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">
                          {person.contact.phone}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Work History */}
                <div className="border-b py-3">
                  <div className="mb-2 flex items-center gap-1.5">
                    <IdentificationIcon className="size-3.5 text-[#9153c5]" />
                    <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      WORK HISTORY
                    </h4>
                  </div>
                  {person.workHistory.map((work, idx) => (
                    <p
                      key={idx}
                      className={idx === 0 ? "mb-1 text-sm" : "text-sm"}
                    >
                      <span className="font-medium text-neutral-700 dark:text-neutral-300">
                        {work.title}
                      </span>{" "}
                    at
                      <span className="text-neutral-700 dark:text-neutral-300">
                      {" "}
                        {work.company}
                      </span>
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {" "}
                        ({work.period})
                      </span>
                    </p>
                  ))}
                </div>

                {/* Signals & Intent */}
                <div className="border-b py-3">
                  <div className="mb-2 flex items-center gap-1.5">
                    <MagnifyingGlassIcon className="size-3.5 text-[#9153c5]" />
                    <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                      SIGNALS & INTENT
                    </h4>
                  </div>
                  <div className="flex flex-col gap-1">
                    {person.signals.map((signal, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <ClockIcon
                          className={`size-3.5 text-${signal.status}-500`}
                        />
                        <span className="text-sm text-neutral-700 dark:text-neutral-300">
                          {signal.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Likes & Dislikes */}
                <div className="border-b py-3">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <HeartIcon className="size-3.5 text-green-500" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          LIKES
                        </h4>
                      </div>
                      <div className="flex flex-col gap-1">
                        {person.likes.map((like, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <CheckIcon className="mt-1 size-3 text-green-500" />
                            <span className="text-sm text-neutral-700 dark:text-neutral-300">
                              {like}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <XMarkIcon className="size-3.5 text-red-500" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          DISLIKES
                        </h4>
                      </div>
                      <div className="flex flex-col gap-1">
                        {person.dislikes.map((dislike, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <XMarkIcon className="mt-1 size-3 text-red-500" />
                            <span className="text-sm text-neutral-700 dark:text-neutral-300">
                              {dislike}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hobbies & Style */}
                <div className="py-3">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <CircleStackIcon className="size-3.5 text-[#9153c5]" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          HOBBIES
                        </h4>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {person.hobbies.map((hobby, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300"
                          >
                            {hobby}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-1.5">
                        <ChatBubbleLeftIcon className="size-3.5 text-[#9153c5]" />
                        <h4 className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                          TALKING STYLE
                        </h4>
                      </div>
                      <p className="text-sm text-neutral-700 dark:text-neutral-300">
                        {person.talkingStyle}
                      </p>
                    </div>
                  </div>
                </div>
              {/* — end scrollable content — */}
              </div>
            {/* — end fixed-height wrapper — */}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
