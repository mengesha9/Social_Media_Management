import Logo from "@/components/interface/logo"
import { cn } from "@/utils/ui/utils"
import Link from "next/link"

export default function ElementLogo({ className }: { className?: string }) {
  return (
    <Link
      href="/dashboard/overview"
      className={cn("flex flex-row items-center gap-2 p-2", className)}
    >
      <Logo size="default" />
    </Link>
  )
}
