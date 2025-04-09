import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"
import { Book } from "lucide-react"
import Link from "next/link"

export default async function ElementBuildLinks() {
  return (
    <div className="flex items-center gap-0">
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
          "ml-2 text-sm font-normal text-gray-700"
        )}
      >
        <Book className="h-4 w-4" />
        Documentation
      </Link>
    </div>
  )
}
