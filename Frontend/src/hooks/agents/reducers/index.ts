import { Evaluation, EvalPost } from "@/hooks/agents/types"

// evaluation reducer
type State = {
  approvedPosts: EvalPost[]
  rejectedPosts: EvalPost[]
  evaluations: Evaluation[]
}

type Action =
  | { type: "APPROVE_POST"; post: EvalPost }
  | { type: "REJECT_POST"; post: EvalPost; evaluation: Evaluation }
  | { type: "RESET" }

export const initialEvaluationState: State = {
  approvedPosts: [],
  rejectedPosts: [],
  evaluations: [],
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
        evaluations: state.evaluations.filter((e) => e.id !== post.id),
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
        evaluations: [
          ...state.evaluations.filter((e) => e.id !== post.id),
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
