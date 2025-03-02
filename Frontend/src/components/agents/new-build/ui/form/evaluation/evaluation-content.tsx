"use client"

import { EvalPost } from "@/hooks/agents/types"

import { TicketIcon } from "@heroicons/react/24/outline"

import { Button } from "@/components/ui/button"

type EvaluationContentProps = {
  post: EvalPost
  buttons?: boolean
  status?: "approved" | "rejected" | "pending"
  onEvaluation?: () => void
  handleApprove?: (post: EvalPost) => void
}

export default function EvaluationContent({
  post,
  buttons = true,
  status,
  onEvaluation,
  handleApprove,
}: EvaluationContentProps) {
  const { content, tone, purpose, style } = post

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-md font-medium">{content}</p>
      </div>
      <ul className="flex flex-col gap-2">
        <li>
          <p className="text-xs">
            <span className="font-medium">Tone:</span> {tone}
          </p>
        </li>
        <li>
          <p className="text-xs">
            <span className="font-medium">Purpose:</span> {purpose}
          </p>
        </li>
        <li>
          <p className="text-xs">
            <span className="font-medium">Style:</span> {style}
          </p>
        </li>
      </ul>
      {buttons && handleApprove && onEvaluation && status && (
        <div className="flex flex-row justify-between">
          <div className="flex flex-row gap-2 transition-all ease-in-out duration-500">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => handleApprove(post)}
              disabled={status === "approved"}
            >
              {status === "approved" ? "Approved" : "Approve"}
            </Button>
            <Button
              variant={status === "rejected" ? "destructive" : "outline"}
              size="sm"
              type="button"
              onClick={onEvaluation}
              disabled={status === "rejected"}
            >
              {status === "rejected" ? "Rejected" : "Reject"}
            </Button>
          </div>
          {status === "rejected" && (
            <div className="flex flex-row gap-2">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={onEvaluation}
              >
                Feedback
                <TicketIcon className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
