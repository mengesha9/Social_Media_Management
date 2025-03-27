import React from "react"
import Link from "next/link"

import { ChevronDownIcon } from "@heroicons/react/24/outline"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Image from "next/image"
import getPublicUrl from "@/lib/getPublicUrl"

const CreateAgent = () => {
  const types = [
    {
      name: "X",
      available: true,
      source: `${getPublicUrl()}/branding/external/illustrations/x.svg`,
    },
    {
      name: "LinkedIn",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/linkedin.svg`,
    },
    {
      name: "Facebook",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/facebook.svg`,
    },
    {
      name: "Discord",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/discord.svg`,
    },
    {
      name: "Telegram",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/Telegram.svg`,
    },
    {
      name: "Instagram",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/instagram.svg`,
    },
    {
      name: "Slack",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/Slack.svg`,
    },
    {
      name: "Swarms",
      available: false,
      source: `${getPublicUrl()}/branding/external/illustrations/swarms.svg`,
    },
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>
          Build new AI Agent <ChevronDownIcon className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {types.map((type) => (
          <DropdownMenuItem key={type.name} disabled={!type.available}>
            <Link
              href={
                type.available ? "/dashboard/ai-agents/new-build?step=1" : ""
              }
              className="flex items-center justify-between gap-4 w-full"
            >
              <div className="flex items-center gap-2 text-gray-500">
                <Image
                  src={type.source}
                  alt={type.name}
                  width={16}
                  height={16}
                />
                <span className="text-sm font-medium">{type.name}</span>
              </div>
              {!type.available && (
                <div className="text-xs text-gray-500 border border-gray-200 rounded-md px-2 py-[2px]">
                  Coming Soon
                </div>
              )}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default CreateAgent
