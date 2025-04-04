import Image from "next/image"

export default function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const baseWidth = 101
  const baseHeight = 37
  const scalingRatios = {
    sm: 0.75,
    md: 1,
    lg: 1.25,
  }

  return (
    <Image
      src="/main/internal/agent-logo.svg"
      alt="Agent Logo"
      width={baseWidth * scalingRatios[size]}
      height={baseHeight * scalingRatios[size]}
      priority
    />
  )
}
