import React from "react"
import CardHeader from "./card-header"
import CardPost from "./card-post"
import CardSuggestedReply from "./card-suggested-reply"
import CardActions from "./card-actions"
import { InteractionContent } from "../../preview-interaction"
import { getTypewriterInstance } from "./card-suggested-reply"

const CardContent = ({
  type,
  agentName,
  mediaName,
  timestamp,
  post,
  suggestedReply,
  reply,
  onAccept,
  onReject,
}: InteractionContent & {
  onAccept: () => void
  onReject: () => void
}) => {
  return (
    <div className="flex-1 flex flex-col gap-3 pb-4">
      <CardHeader type={type} agentName={agentName} timestamp={timestamp} />
      <CardPost {...post}>
        {suggestedReply && <CardSuggestedReply message={suggestedReply} />}
      </CardPost>
      {reply && mediaName && <CardPost isReply={true} {...reply} />}
      {type === "reply-request" && (
        <CardActions
          onAccept={onAccept}
          onReject={onReject}
          typewriterInstance={getTypewriterInstance()}
        />
      )}
    </div>
  )
}

export default CardContent
