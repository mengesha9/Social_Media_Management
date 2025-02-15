import { Skeleton } from "@/components/ui/skeleton"
import getPublicUrl from "@/lib/getPublicUrl"
import { cn } from "@/lib/utils"
import Image from "next/image"
import Link from "next/link"

const Card = ({
  children,
  theme = "light",
  className,
  onClick,
  href,
  type = "link",
  target = "_self",
  labelContent,
  isLoading = false,
  gap = "md",
  direction = "column",
}: {
  children: React.ReactNode
  theme?: "light" | "dark"
  className?: string
  onClick?: () => void
  href?: string
  type?: "button" | "link" | "default" | "label"
  target?: "_blank" | "_self" | "_parent" | "_top"
  labelContent?: React.ReactNode | string
  isLoading?: boolean
  gap?: "none" | "xs" | "sm" | "md" | "lg"
  direction?: "column" | "row"
}) => {
  const gapClasses = {
    none: "gap-0",
    xs: "gap-1",
    sm: "gap-2",
    md: "gap-4",
    lg: "gap-6",
  }

  const gapClass = gapClasses[gap]

  const classes = cn(
    `relative bg-white border border-gray-200 hover:shadow-sm rounded-lg gap-4 p-4 pb-6 overflow-hidden flex-1`,
    theme === "dark" &&
      "bg-gradient-to-tr from-[#171515] to-[rgba(23,21,21,0.8)] bg-center bg-no-repeat border border-gray-900",
    className,
    type === "label" && "flex-1 -m-[1px] mt-0"
  )

  const content = (
    <div className={classes} onClick={type === "default" ? onClick : undefined}>
      {theme === "dark" && (
        <>
          <div className="absolute inset-0 w-full bg-gray-950/20 opacity-50"></div>
          <div className="absolute ml-auto inset-0 w-3/4 opacity-50">
            <Image
              src={`${getPublicUrl()}/branding/internal/backgrounds/background-pattern.svg`}
              alt="Background pattern"
              className="object-cover"
              fill={true}
            />
          </div>
        </>
      )}
      <div
        className={cn(
          "relative z-10 flex",
          direction === "column" ? "flex-col" : "flex-row",
          gapClass
        )}
      >
        {children}
      </div>
    </div>
  )

  if (href && type === "link") {
    return (
      <Link href={href} target={target}>
        {content}
      </Link>
    )
  }

  if (onClick && type === "button") {
    return <button onClick={onClick}>{content}</button>
  }

  if (type === "label") {
    return (
      <div className="flex flex-col border rounded-lg bg-white overflow-hidden">
        <div className="px-4 h-11 flex items-center">
          {isLoading ? (
            <Skeleton className="h-6 w-28" />
          ) : (
            <span className="text-sm text-gray-700 font-medium">
              {labelContent}
            </span>
          )}
        </div>
        {content}
      </div>
    )
  }

  return content
}

export default Card
