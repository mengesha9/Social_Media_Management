import React from "react"
import HeaderButton from "../header-button"
import { triggerConfetti } from "./confetti"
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
      <HeaderButton
        variant="primary"
        size="xs"
        onClick={handleAccept}
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-md hover:shadow-md"
      >
        Accept
      </HeaderButton>
      <HeaderButton
        variant="outline"
        size="xs"
        onClick={onReject}
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-sm hover:shadow-md"
      >
        Reject
      </HeaderButton>
    </div>
  )
}

export default CardActions
