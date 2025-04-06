import { cn } from "@/lib/utils"
import { Book } from "lucide-react"
import Link from "next/link"
import { buttonVariants } from "../../ui/button"

export default async function ElementBuildLinks() {
  return (
    <div className="flex gap-0 items-center">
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
      <Link
        href="/docs"
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "text-sm font-normal text-gray-700 ml-2"
        )}
      >
        <Book className="w-4 h-4" />
        Documentation
      </Link>
    </div>
  )
}
