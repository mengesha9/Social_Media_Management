import { Button, buttonVariants } from "@/components/ui/button"
import { VariantProps } from "class-variance-authority"
import { CircleHelpIcon } from "lucide-react"
import Link from "next/link"

export default function SupportButton({
  variant = "outline",
  className,
}: {
  variant?: VariantProps<typeof buttonVariants>["variant"]
  className?: string
}) {

  return (
    <Link
      href="https://cal.com/team/squib/support"
      target="_blank"
      rel="noopener noreferrer"
    >
      <Button
        variant={variant}
        className={className}
      >
        Support <CircleHelpIcon className="size-4" />
      </Button>
    </Link>
  )
}
