"use client"

import { useEffect, useReducer } from "react"

import {
  EvaluationPostEdit,
  EvaluationPostEditFeedback,
} from "@/hooks/agents/types"
import {
  evaluationReducer,
  initialEvaluationState,
} from "@/hooks/agents/reducers"

const useEvaluation = () => {
  const [state, dispatch] = useReducer(
    evaluationReducer,
    initialEvaluationState
  )

  useEffect(() => {
    console.log("State: ", state)
  }, [state])

  const handleApprove = (post: EvaluationPostEdit) => {
    dispatch({ type: "APPROVE_POST", post })
  }

  const handleReject = (
    post: EvaluationPostEdit,
    evaluation: EvaluationPostEditFeedback
  ) => {
    dispatch({ type: "REJECT_POST", post, evaluation })
  }

  const getCurrentEvaluation = (post: EvaluationPostEdit) => {
    return state.improvements.find((evaluation) => evaluation.id === post.id)
  }

  const getPostStatus = (post: EvaluationPostEdit) => {
    if (state.approvedPosts.find((p) => p.id === post.id)) {
      return "approved"
    } else if (state.rejectedPosts.find((p) => p.id === post.id)) {
      return "rejected"
    } else {
      return "pending"
    }
  }

  const resetEvaluations = () => {
    dispatch({ type: "RESET" })
  }

  const isDeployable =
    state.rejectedPosts.length === 0 && state.approvedPosts.length === 4
  const isEvaluations =
    state.rejectedPosts.length > 0 &&
    state.rejectedPosts.length + state.approvedPosts.length === 4

  return {
    approvedPosts: state.approvedPosts,
    rejectedPosts: state.rejectedPosts,
    improvements: state.improvements,
    handleApprove,
    handleReject,
    getCurrentEvaluation,
    getPostStatus,
    resetEvaluations,
    isDeployable,
    isEvaluations,
  }
}

export default useEvaluation
