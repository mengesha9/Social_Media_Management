import {
  EvaluationPostEdit,
  EvaluationPostEditFeedback,
} from "@/hooks/agents/types"

// evaluation reducer
type State = {
  approvedPosts: EvaluationPostEdit[]
  rejectedPosts: EvaluationPostEdit[]
  improvements: EvaluationPostEditFeedback[]
}

type Action =
  | { type: "APPROVE_POST"; post: EvaluationPostEdit }
  | {
      type: "REJECT_POST"
      post: EvaluationPostEdit
      evaluation: EvaluationPostEditFeedback
    }
  | { type: "RESET" }

export const initialEvaluationState: State = {
  approvedPosts: [],
  rejectedPosts: [],
  improvements: [],
}

export const evaluationReducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "APPROVE_POST": {
      const { post } = action
      return {
        approvedPosts: [
          ...state.approvedPosts.filter((p) => p.id !== post.id),
          post,
        ],
        rejectedPosts: state.rejectedPosts.filter((p) => p.id !== post.id),
        improvements: state.improvements.filter((e) => e.id !== post.id),
      }
    }
    case "REJECT_POST": {
      const { post, evaluation } = action
      return {
        approvedPosts: state.approvedPosts.filter((p) => p.id !== post.id),
        rejectedPosts: [
          ...state.rejectedPosts.filter((p) => p.id !== post.id),
          post,
        ],
        improvements: [
          ...state.improvements.filter((e) => e.id !== post.id),
          evaluation,
        ],
      }
    }
    case "RESET": {
      return initialEvaluationState
    }
    default:
      return state
  }
}
