import React from "react"

import {
  CheckCircleIcon,
  ExclamationCircleIcon,
} from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"
import SectionLayout from "@/components/layout/section-layout"
import { cn } from "@/lib/utils"

const AlertMessage = ({
  header = "Pending action!",
  subheading = "Please verify your email address. A link has been sent to the email address associated to this account.",
  horizontalPadding = "sm",
  variant = "warning",
  buttonText = "Resend verification email",
  buttonOnClick = () => {},
}: {
  header?: string
  subheading?: string
  horizontalPadding?: "none" | "sm" | "md" | "lg"
  variant?: "warning" | "success"
  buttonText?: string
  buttonOnClick?: () => void
  isButtonDisabled?: boolean
}) => {
  const iconStyles = {
    warning: {
      background: "bg-orange-50 border-[0.5px] border-orange-400",
      heading: "text-gray-900",
      subheading: "text-gray-500",
      button: "text-orange-600 hover:text-orange-700",
    },
    success: {
      background: "bg-green-50 border-[0.5px] border-green-400",
      heading: "text-green-800",
      subheading: "text-green-700",
      button: "text-green-800 hover:text-green-900",
    },
  }

  const warningIcon = (
    <div className="flex h-fit w-fit p-[3px] rounded-full border-[1.75px] border-orange-500/20">
      <div className="flex h-fit w-fit p-[2px] rounded-full border-[1.75px] border-orange-500/50">
        <ExclamationCircleIcon className="w-5 h-5 text-orange-600 stroke-[2]" />
      </div>
    </div>
  )

  const successIcon = (
    <CheckCircleIcon className="w-9 h-9 text-green-600 stroke-[1.5]" />
  )

  const backgroundStyles = iconStyles[variant].background
  const headingStyles = iconStyles[variant].heading
  const subheadingStyles = iconStyles[variant].subheading
  const buttonStyles = iconStyles[variant].button

  const icon =
    variant === "warning"
      ? warningIcon
      : variant === "success"
        ? successIcon
        : null

  return (
    <SectionLayout
      flexDirection="row"
      className="justify-between items-center"
      horizontalPadding={horizontalPadding}
    >
      <div
        className={cn(
          "flex flex-row gap-3 rounded-lg p-3 w-full shadow-sm",
          backgroundStyles
        )}
      >
        {icon}
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <h2 className={cn("text-lg font-medium", headingStyles)}>
              {header}
            </h2>
            <h2 className={cn("text-sm", subheadingStyles)}>{subheading}</h2>
          </div>
          <Button
            className={cn("p-0 w-fit", buttonStyles)}
            variant="link"
            onClick={buttonOnClick}
            type="button"
          >
            {buttonText}
          </Button>
        </div>
      </div>
    </SectionLayout>
  )
}

export default AlertMessage
