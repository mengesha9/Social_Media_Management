import Image from "next/image"
import Link from "next/link"
import React from "react"

const Logo = ({
  href,
  className,
  type = "agent",
  size = "default",
}: {
  href?: string
  className?: string
  type?: "agent" | "general"
  size?: "default" | "sm" | "xs"
}) => {
  const imageSizes = {
    agent: {
      default: {
        width: 98,
        height: 34,
      },
      sm: {
        width: 49,
        height: 17,
      },
      xs: {
        width: 24,
        height: 8,
      },
    },
    general: {
      default: {
        width: 100,
        height: 100,
      },
      sm: {
        width: 50,
        height: 50,
      },
      xs: {
        width: 25,
        height: 25,
      },
    },
  }

  const image =
    type === "agent"
      ? `/branding/internal/agent-logo.svg`
      : `/branding/internal/logo.png`

  const defaultClasses = "w-auto h-auto rounded-md overflow-hidden"

  if (!href) {
    return (
      <div
        className={`h-fit w-fit ${className} ${
          type === "general" && defaultClasses
        }`}
      >
        <Image
          src={image}
          alt="Logo"
          width={imageSizes[type][size].width}
          height={imageSizes[type][size].height}
          className="h-auto w-auto"
          priority
        />
      </div>
    )
  }

  return (
    <Link href={href} className="cursor-pointer">
      <div
        className={`h-fit w-fit ${className} ${
          type === "general" && defaultClasses
        }`}
      >
        <Image
          src={image}
          alt="Logo"
          width={imageSizes[type][size].width}
          height={imageSizes[type][size].height}
          className="h-auto w-auto"
          priority
        />
      </div>
    </Link>
  )
}

export default Logo
