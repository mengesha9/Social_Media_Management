import DiscordIcon from "@/components/interface/brand-icons/discord-icon"
import FacebookIcon from "@/components/interface/brand-icons/facebook-icon"
import InstagramIcon from "@/components/interface/brand-icons/instagram-icon"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import SlackIcon from "@/components/interface/brand-icons/slack-icon"
import TelegramIcon from "@/components/interface/brand-icons/telegram-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { BookIcon, BotIcon, LayoutGridIcon, SettingsIcon } from "lucide-react"

export const DASHBOARD_NAV_LINKS = [
  {
    label: "Overview",
    href: "/dashboard/overview",
    icon: <LayoutGridIcon className="h-5 w-5 stroke-[1.8]" />,
    external: false,
    separatorAfter: false,
  },
  {
    label: "Agents",
    href: "/dashboard/agents",
    icon: <BotIcon className="h-5 w-5 stroke-[1.8]" />,
    external: false,
    separatorAfter: true,
  },
  {
    label: "Settings",
    href: "/dashboard/settings/account",
    icon: <SettingsIcon className="h-5 w-5 stroke-[1.8]" />,
    external: false,
    separatorAfter: false,
  },
  {
    label: "Docs",
    href: "/docs/get-started",
    icon: <BookIcon className="h-5 w-5 stroke-[1.8]" />,
    external: true,
    separatorAfter: false,
  },
]

export const BUILD_NEW_AGENT_DROPDOWN_LINKS = [
  {
    label: "X (formerly Twitter)",
    href: "/dashboard/agents/build",
    icon: <TwitterIcon className="h-5 w-5" />,
    isDisabled: false,
  },
  {
    label: "LinkedIn",
    href: "/dashboard/agents/build",
    icon: <LinkedInIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Instagram",
    href: "/dashboard/agents/build",
    icon: <InstagramIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Discord",
    href: "/dashboard/agents/build",
    icon: <DiscordIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Telegram",
    href: "/dashboard/agents/build",
    icon: <TelegramIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Facebook",
    href: "/dashboard/agents/build",
    icon: <FacebookIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Swarms",
    href: "/dashboard/agents/build",
    icon: <BotIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Slack",
    href: "/dashboard/agents/build",
    icon: <SlackIcon className="h-5 w-5" />,
    isDisabled: true,
  },
]
