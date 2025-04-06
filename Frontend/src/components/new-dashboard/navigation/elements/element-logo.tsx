import Logo from "@/components/new-dashboard/branding/logo"
import { cn } from "@/lib/utils"
import Link from "next/link"

export default function ElementLogo({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard/overview"
      className={cn("flex flex-row items-center gap-2 p-2", className)}
    >
      <Logo size="md" />
    </Link>
  )
}
