import LogoSVG from "@/components/interface/logo/logo-svg"
import { cn } from "@/utils/ui/utils"
import Link from "next/link"

export default function Logo({
  href,
  size = "default",
  className,
}: {
  href?: string
  size?: "default" | "sm"
  className?: string
}) {
  // Logo sizes
  const sizes = {
    default: {
      height: 40,
      width: 115,
    },
    sm: {
      height: 34,
      width: 98,
    },
  }

  // If href is provided, wrap the logo in a link
  if (href) {
    return (
      <Link href={href} className={cn(className)}>
        <LogoSVG height={sizes[size].height} width={sizes[size].width} />
      </Link>
    )
  }

  // If href is not provided, return the logo
  return (
    <div className={cn("flex w-fit items-center", className)}>
      <LogoSVG height={sizes[size].height} width={sizes[size].width} />
    </div>
  )
}
