import React from "react"
import Button from "@/components/landing/ui/button"
import { triggerConfetti } from "@/components/magicui/confetti"

const CardActions = ({
  onAccept = () => {},
  onReject = () => {},
}: {
  onAccept?: () => void
  onReject?: () => void
}) => {
  return (
    <div className="flex flex-row gap-2">
      <Button
        variant="primary"
        size="xs"
        onClick={async (e) => {
          onAccept()
          await triggerConfetti(e)
        }}
        hoverEffect={false}
        shadowEffect={false}
        className="shadow-sm hover:shadow-md"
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
