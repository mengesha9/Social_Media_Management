import React, { useEffect, useRef, useState, useCallback } from "react"
import Image from "next/image"
import { motion } from "motion/react"
import { TextRevealSize } from "./ui/text-reveal-size"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import InstagramIcon from "@/components/interface/brand-icons/instagram-icon"
import DiscordIcon from "@/components/interface/brand-icons/discord-icon"
import FacebookIcon from "@/components/interface/brand-icons/facebook-icon"

const platforms = [
  {
    IconComponent: TwitterIcon,
    alt: "Twitter",
    title: "Twitter Automation",
    description:
      "Posting on Twitter is a grind. Squib's AI learns your voice and engages for you - authentically.",
    comingSoon: false,
  },
  {
    IconComponent: LinkedInIcon,
    alt: "LinkedIn",
    title: "LinkedIn Outreach",
    description:
      "Squib analyzes your LinkedIn feed delivering high quality posts and replies to your audience.",
    comingSoon: true,
  },
  {
    IconComponent: FacebookIcon,
    alt: "Facebook",
    title: "Facebook Community Engagement",
    description:
      "Auto-join communities, engage with members, and grow your presence.",
    comingSoon: true,
  },
  {
    IconComponent: InstagramIcon,
    alt: "Instagram",
    title: "Instagram Consistency",
    description:
      "Generate high-value captions alongside high quality images with automated DM campaigns.",
    comingSoon: true,
  },
  {
    IconComponent: DiscordIcon,
    alt: "Discord",
    title: "Discord Moderation",
    description:
      "Moderate your server asynchronously, answer questions, and engage with your community automatically.",
    comingSoon: true,
  },
]
