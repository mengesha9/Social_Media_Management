"use client"

import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"
import { LinkIcon } from "@heroicons/react/24/outline"
import Link from "next/link"
import { usePathname } from "next/navigation"

export default function SectionLink({
  slug,
  className,
}: {
  slug: string
  className?: string
}) {
  const pathname = usePathname()
  return (
    <div>
      <Link
        href={`${pathname}#${slug}`}
        className={cn(
          buttonVariants({ variant: "outline", size: "icon-xs" }),
          className
        )}
      >
        <LinkIcon className="h-2 w-2" />
      </Link>
    </div>
  )
}
