import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { ComponentPropsWithoutRef, ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"

interface BentoGridProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode
  className?: string
}

interface BentoCardProps extends ComponentPropsWithoutRef<"div"> {
  name: string
  className: string
  background: ReactNode
  Icon: React.ElementType
  description: string
  href: string
  customContent?: ReactNode
}

const BentoGrid = ({ children, className, ...props }: BentoGridProps) => {
  return (
    <div
      className={cn(
        "grid w-full grid-flow-dense auto-rows-[22rem] gap-4",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

const BentoCard = ({
  name,
  className,
  background,
  Icon,
  description,
  href,
  customContent,
  ...props
}: BentoCardProps) => {
  // Determine height classes based on whether this is a large or regular card
  const isLargeCard = className.includes("row-span-2")
  const infoSectionHeight = isLargeCard ? "h-1/4" : "h-2/5"
  const customSectionHeight = isLargeCard ? "h-3/4" : "h-3/5"

  return (
    <div
      key={name}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl",
        // Exact same background as section-impact
        "bg-background-secondary",
        // Simple shadow for definition
        "[box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]",
        className
      )}
      {...props}
    >
      <div>{background}</div>

      {/* Info Section - Title and Description */}
      <div
        className={cn(
          "bg-background-secondary z-10 flex flex-col p-6",
          infoSectionHeight
        )}
      >
        <div className="flex items-center gap-3">
          <Icon className="text-foreground h-6 w-6" />
          <h3 className="text-foreground text-xl font-semibold">{name}</h3>
        </div>
        <p className="text-muted-foreground mt-2 text-sm">{description}</p>
      </div>

      {/* Custom Content Section */}
      <div
        className={cn(
          "bg-background-secondary relative w-full",
          customSectionHeight
        )}
      >
        {customContent}
      </div>
    </div>
  )
}

export { BentoCard, BentoGrid }
