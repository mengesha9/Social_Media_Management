import DiscordIcon from "@/components/interface/brand-icons/discord-icon"
import FacebookIcon from "@/components/interface/brand-icons/facebook-icon"
import InstagramIcon from "@/components/interface/brand-icons/instagram-icon"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import TelegramIcon from "@/components/interface/brand-icons/telegram-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"


export const BUILD_NEW_AGENT_DROPDOWN_LINKS = [
  {
    label: "Twitter",
    href: "/build-agent/twitter/setup",
    icon: <TwitterIcon className="h-10 w-10" />,
    isDisabled: false,
  },
  {
    label: "LinkedIn",
    href: "/build-agent/linkedin/setup",
    icon: <LinkedInIcon className="h-10 w-10" />,
    isDisabled: false,
  },
  {
    label: "Instagram",
    href: "/dashboard/agents",
    icon: <InstagramIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Discord",
    href: "/dashboard/agents",
    icon: <DiscordIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Telegram",
    href: "/dashboard/agents",
    icon: <TelegramIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  {
    label: "Facebook",
    href: "/dashboard/agents",
    icon: <FacebookIcon className="h-5 w-5" />,
    isDisabled: true,
  },
  // {
  //   label: "Swarms",
  //   href: "/dashboard/agents",
  //   icon: <BotIcon className="h-5 w-5" />,
  //   isDisabled: true,
  // },
  // {
  //   label: "Slack",
  //   href: "/dashboard/agents",
  //   icon: <SlackIcon className="h-5 w-5" />,
  //   isDisabled: true,
  // },
]
