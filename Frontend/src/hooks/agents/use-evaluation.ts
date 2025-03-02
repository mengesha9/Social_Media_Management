"use client"

import { useReducer } from "react"

import { Evaluation, EvalPost } from "@/hooks/agents/types"
import {
  evaluationReducer,
  initialEvaluationState,
} from "@/hooks/agents/reducers"

const useEvaluation = () => {
  const [state, dispatch] = useReducer(
    evaluationReducer,
    initialEvaluationState
  )

  const handleApprove = (post: EvalPost) => {
    dispatch({ type: "APPROVE_POST", post })
  }

  const handleReject = (post: EvalPost, evaluation: Evaluation) => {
    dispatch({ type: "REJECT_POST", post, evaluation })
  }

  const getCurrentEvaluation = (post: EvalPost) => {
    return state.evaluations.find((evaluation) => evaluation.id === post.id)
  }

  const getPostStatus = (post: EvalPost) => {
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
    evaluations: state.evaluations,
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
