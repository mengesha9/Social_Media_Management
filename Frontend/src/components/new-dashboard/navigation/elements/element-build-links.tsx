import { cn } from "@/lib/utils"
import Link from "next/link"
import { buttonVariants } from "../../ui/button"

export default async function ElementBuildLinks() {
  return (
    <div className="flex gap-2 items-center">
      <Link
        href="/terms"
        className={cn(
          buttonVariants({ variant: "link" }),
          "text-sm font-normal text-gray-700"
        )}
      >
        Terms of Service
      </Link>
      <span className="text-sm font-normal">•</span>
      <Link
        href="/terms"
        className={cn(
          buttonVariants({ variant: "link" }),
          "text-sm font-normal text-gray-700"
        )}
      >
        Privacy Policy
      </Link>
    </div>
  )
}
