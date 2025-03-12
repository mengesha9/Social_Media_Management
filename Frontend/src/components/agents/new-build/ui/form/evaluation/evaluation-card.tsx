"use client"

import { useState } from "react"

import {
  EvaluationPostEdit,
  EvaluationPostEditFeedback,
} from "@/hooks/agents/types"

import EvaluationContent from "@/components/agents/new-build/ui/form/evaluation/evaluation-content"
import EvaluationDialog from "@/components/agents/new-build/ui/form/evaluation/evaluation-dialog"

type EvaluationPostProps = {
  post: EvaluationPostEdit
  handleApprove: (post: EvaluationPostEdit) => void
  handleReject: (
    post: EvaluationPostEdit,
    evaluation: EvaluationPostEditFeedback
  ) => void
  getCurrentEvaluation: (
    post: EvaluationPostEdit
  ) => EvaluationPostEditFeedback | undefined
  status: "approved" | "rejected" | "pending"
}

export default function EvaluationCard({
  post,
  handleApprove,
  handleReject,
  getCurrentEvaluation,
  status,
}: EvaluationPostProps) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <EvaluationDialog
        post={post}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        handleReject={handleReject}
        getCurrentEvaluation={getCurrentEvaluation}
      />
      <div className="flex flex-col gap-2 border border-gray-200 rounded-md p-4">
        <EvaluationContent
          post={post}
          onEvaluation={() => setIsOpen(true)}
          handleApprove={handleApprove}
          status={status}
          buttons={true}
        />
      </div>
    </>
  )
}
