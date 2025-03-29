import React from "react"
// import Button from "@/components/landing/ui/button";
import Button from "../../../../../ui/button"
import { triggerConfetti } from "@/components/magicui/confetti"
import { stopTypewriter } from "./card-suggested-reply"
import Typewriter from "typewriter-effect/dist/core"

const CardActions = ({
  onAccept = () => {},
  onReject = () => {},
  typewriterInstance = null,
}: {
  onAccept?: () => void
  onReject?: () => void
  typewriterInstance?: Typewriter | null
}) => {
  const handleAccept = async (e: React.MouseEvent<HTMLElement>) => {
    // Stop the typewriter
    stopTypewriter(typewriterInstance)

    // Call the original onAccept handler
    onAccept()

    // Trigger confetti
    await triggerConfetti(e)
  }

  return (
    <div className="flex flex-row gap-2">
      <Button
        variant="primary"
        size="xs"
        onClick={handleAccept}
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-md hover:shadow-md"
      >
        Accept
      </Button>
      <Button
        variant="outline"
        size="xs"
        onClick={onReject}
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-sm hover:shadow-md"
      >
        Reject
      </Button>
    </div>
  )
}

export default CardActions
