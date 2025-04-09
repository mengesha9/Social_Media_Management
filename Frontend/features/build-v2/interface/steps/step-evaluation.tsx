import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import {
  CharacterEvaluation,
  CharacterEvaluationEdit,
  EvaluationMetadata,
  EvaluationPost,
  EvaluationPostEdit,
  EvaluationPostEditFeedback,
} from "@/types/agent"
import { cn } from "@/utils/ui/utils"
import { TicketIcon } from "lucide-react"
import { useEffect, useState } from "react"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"

const formatEvaluationPosts = (
  posts: EvaluationPost[]
): EvaluationPostEdit[] => {
  return posts.map((post, index) => ({
    id: index.toString(),
    content: post.content,
    tone: post.tone,
    purpose: post.purpose,
    styleTechniques: post.styleTechniques,
  }))
}

const formatEvaluationPostsForDeployment = (
  evaluation: CharacterEvaluationEdit
): CharacterEvaluation => {
  const updatedAcceptedPosts = evaluation.acceptedPosts.map((post) => ({
    content: post.content,
    tone: post.tone,
    purpose: post.purpose,
    styleTechniques: post.styleTechniques,
  }))

  const updatedRejectedPosts = evaluation.rejectedPosts.map((post) => ({
    content: post.content,
    tone: post.tone,
    purpose: post.purpose,
    styleTechniques: post.styleTechniques,
  }))

  const updatedImprovements = evaluation.improvements.map((improvement) => {
    const post = evaluation.rejectedPosts.find(
      (post) => post.id === improvement.id
    )

    const postWithoutId = {
      content: post?.content ?? "",
      tone: post?.tone ?? "",
      purpose: post?.purpose ?? "",
      styleTechniques: post?.styleTechniques ?? [],
    }

    return {
      post: postWithoutId,
      metadata: improvement.metadata,
      feedback: improvement.feedback,
    }
  })

  return {
    acceptedPosts: updatedAcceptedPosts,
    rejectedPosts: updatedRejectedPosts,
    improvements: updatedImprovements,
  }
}

const metadataOptions: EvaluationMetadata[] = [
  "Tone",
  "Writing Style",
  "Content Length",
  "Topic Focus",
  "Personality",
  "Engagement Style",
]

export default function StepEvaluation() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const {
    mode,
    evaluationPosts,
    handleDeployAgent,
    handleUpdateAgent,
    handleEvaluatePosts,
  } = useAgentBuild()
  const { handleUserChangedAgentList } = useAgentStatus()

  // Initial posts to display
  const [initialPosts, setInitialPosts] = useState<EvaluationPostEdit[]>(
    formatEvaluationPosts(evaluationPosts)
  )

  // Evaluation state
  const [evaluation, setEvaluation] = useState<CharacterEvaluationEdit>({
    acceptedPosts: [],
    rejectedPosts: [],
    improvements: [],
  })

  // Feedback dialog
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false)
  const [feedback, setFeedback] = useState<
    EvaluationPostEditFeedback & { post: EvaluationPostEdit }
  >({
    id: "",
    metadata: [],
    feedback: "",
    post: {
      id: "",
      content: "",
      tone: "",
      purpose: "",
      styleTechniques: [],
    },
  })

  useEffect(() => {
    setInitialPosts(formatEvaluationPosts(evaluationPosts))
    setEvaluation({
      acceptedPosts: [],
      rejectedPosts: [],
      improvements: [],
    })
  }, [evaluationPosts])

  const onCompleteEvaluation = async () => {
    setIsLoading(true)
    if (mode === "build") {
      const { error } = await handleDeployAgent()
      if (error) {
        toast({
          title: "Failed to create agent",
          description: error,
        })
      } else {
        router.push("/dashboard/agents")
      }
    } else {
      const { error } = await handleUpdateAgent()
      if (error) {
        toast({
          title: "Failed to update agent",
          description: error,
        })
      } else {
        router.push("/dashboard/agents")
      }
    }
    setIsLoading(false)
  }

  const onSubmitEvaluation = async () => {
    setIsLoading(true)
    const evaluationForDeployment =
      formatEvaluationPostsForDeployment(evaluation)
    setEvaluation({
      acceptedPosts: [],
      rejectedPosts: [],
      improvements: [],
    })
    await handleEvaluatePosts(evaluationForDeployment)
    setIsLoading(false)
  }

  const handleReject = (
    post: EvaluationPostEdit,
    feedback: EvaluationPostEditFeedback
  ) => {
    let updatedAcceptedPosts = evaluation.acceptedPosts
    const updatedRejectedPosts = [...evaluation.rejectedPosts]
    const updatedImprovements = [...evaluation.improvements]

    // Remove from accepted posts if it exists there
    if (evaluation.acceptedPosts.includes(post)) {
      updatedAcceptedPosts = evaluation.acceptedPosts.filter(
        (p) => p.id !== post.id
      )
    }

    // Update or add to rejected posts
    const existingRejectedPostIndex = updatedRejectedPosts.findIndex(
      (p) => p.id === post.id
    )

    if (existingRejectedPostIndex !== -1) {
      // Replace existing post
      updatedRejectedPosts[existingRejectedPostIndex] = post
    } else {
      // Add new post
      updatedRejectedPosts.push(post)
    }

    // Update or add to improvements
    const existingImprovementIndex = updatedImprovements.findIndex(
      (p) => p.id === feedback.id
    )

    if (existingImprovementIndex !== -1) {
      // Replace existing feedback
      updatedImprovements[existingImprovementIndex] = feedback
    } else {
      // Add new feedback
      updatedImprovements.push(feedback)
    }

    setEvaluation(() => ({
      acceptedPosts: updatedAcceptedPosts,
      rejectedPosts: updatedRejectedPosts,
      improvements: updatedImprovements,
    }))

    setFeedbackOpen(false)
    setFeedback({
      id: "",
      metadata: [],
      feedback: "",
      post: {
        id: "",
        content: "",
        tone: "",
        purpose: "",
        styleTechniques: [],
      },
    })
  }

  const handleApprove = (post: EvaluationPostEdit) => {
    const updatedRejectedPosts = evaluation.rejectedPosts.filter(
      (p) => p.id !== post.id
    )
    const updatedImprovements = evaluation.improvements.filter(
      (p) => p.id !== post.id
    )

    setEvaluation((prev) => ({
      rejectedPosts: updatedRejectedPosts,
      acceptedPosts: [...prev.acceptedPosts, post],
      improvements: updatedImprovements,
    }))
  }

  const openFeedback = (id: string) => {
    setFeedbackOpen(true)

    const improvement = evaluation.improvements.find(
      (improvement) => improvement.id === id
    )

    setFeedback({
      id,
      metadata: improvement?.metadata ?? [],
      feedback: improvement?.feedback ?? "",
      post: initialPosts.find((post) => post.id === id) ?? {
        id: "",
        content: "",
        tone: "",
        purpose: "",
        styleTechniques: [],
      },
    })
  }

  const isReadyForDeployment =
    evaluation.acceptedPosts.length === 4 &&
    evaluation.rejectedPosts.length === 0 &&
    evaluation.improvements.length === 0

  const isReadyForEvaluation =
    evaluation.acceptedPosts.length + evaluation.rejectedPosts.length === 4 &&
    evaluation.improvements.length === evaluation.rejectedPosts.length

  return (
    <>
      <StepWrapper>
        <StepWrapperInner type="wrapper">
          <StepHeader currentStepData={6} />
          <StepWrapperInner>
            <div className="grid grid-cols-2 gap-4">
              {initialPosts.map((post) => (
                <DisplayEvaluationPosts
                  key={post.id}
                  post={post}
                  handleApprove={handleApprove}
                  openFeedback={() => openFeedback(post.id)}
                  isRejected={evaluation.rejectedPosts.includes(post)}
                  isApproved={evaluation.acceptedPosts.includes(post)}
                />
              ))}
            </div>
          </StepWrapperInner>
        </StepWrapperInner>
        <div className="flex flex-row justify-end">
          <Button
            size="sm"
            onClick={
              isReadyForDeployment ? onCompleteEvaluation : onSubmitEvaluation
            }
            disabled={!isReadyForDeployment && !isReadyForEvaluation}
            loading={isLoading}
          >
            {mode === "build"
              ? isReadyForDeployment
                ? "Create Agent"
                : "Evaluate Posts"
              : isReadyForEvaluation
                ? "Update Agent"
                : "Evaluate Posts"}
          </Button>
        </div>
      </StepWrapper>
      <FeedbackDialog
        open={feedbackOpen}
        onOpenChange={setFeedbackOpen}
        handleReject={handleReject}
        feedback={feedback}
        setFeedback={setFeedback}
      />
    </>
  )
}

function DisplayEvaluationPosts({
  post,
  handleApprove,
  openFeedback,
  isRejected,
  isApproved,
}: {
  post: EvaluationPostEdit
  handleApprove: (post: EvaluationPostEdit) => void
  openFeedback: () => void
  isRejected: boolean
  isApproved: boolean
}) {
  const { content, tone, purpose, styleTechniques } = post

  return (
    <div className="col-span-1 flex flex-col justify-between gap-6 rounded-md border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-2">
        <div className="text-sm font-medium">{content}</div>
        <div className="flex flex-col gap-1">
          <div className="text-xs">
            <span className="font-medium">Tone:</span> {tone}
          </div>
          <div className="text-xs">
            <span className="font-medium">Purpose:</span> {purpose}
          </div>
          <div className="text-xs">
            <span className="font-medium">Style Techniques:</span>{" "}
            {styleTechniques.join(", ")}
          </div>
        </div>
      </div>
      <div className="flex flex-row justify-between">
        <div className="flex flex-row gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleApprove(post)}
            disabled={isApproved}
          >
            Approve
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={openFeedback}
            disabled={isRejected}
          >
            Reject
          </Button>
        </div>
        {isRejected && (
          <Button size="sm" variant="outline" onClick={openFeedback}>
            Feedback
            <TicketIcon className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}

function FeedbackDialog({
  open,
  onOpenChange,
  handleReject,
  feedback,
  setFeedback,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  handleReject: (
    post: EvaluationPostEdit,
    feedback: EvaluationPostEditFeedback
  ) => void
  feedback: EvaluationPostEditFeedback & { post: EvaluationPostEdit }
  setFeedback: (
    feedback: EvaluationPostEditFeedback & { post: EvaluationPostEdit }
  ) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Feedback</DialogTitle>
          <DialogDescription>
            Please provide feedback for the post.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <div className="flex flex-col gap-4">
          <div className="text-sm font-medium">{feedback.post.content}</div>
          <div className="flex flex-col gap-1">
            <div className="text-sm">
              <span className="font-medium">Tone:</span> {feedback.post.tone}
            </div>
            <div className="text-sm">
              <span className="font-medium">Purpose:</span>{" "}
              {feedback.post.purpose}
            </div>
            <div className="text-sm">
              <span className="font-medium">Style Techniques:</span>{" "}
              {feedback.post.styleTechniques.join(", ")}
            </div>
          </div>
        </div>
        <Separator />
        <form
          onSubmit={() => handleReject(feedback.post, feedback)}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-3">
            <span className="text-sm font-medium">What could be improved?</span>
            <div className="flex flex-row flex-wrap gap-2">
              {metadataOptions.map((metadata) => (
                <button
                  key={metadata}
                  type="button"
                  className={cn(
                    "cursor-pointer rounded-md border border-gray-200 px-2 py-1 text-xs",
                    feedback.metadata.includes(metadata) && "bg-gray-100"
                  )}
                  onClick={() =>
                    setFeedback({
                      ...feedback,
                      metadata: feedback.metadata.includes(metadata)
                        ? feedback.metadata.filter((m) => m !== metadata)
                        : [...feedback.metadata, metadata],
                    })
                  }
                >
                  {metadata}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <span className="text-sm font-medium">
              What specific changes would you like?
            </span>
            <Textarea
              placeholder="Enter feedback here..."
              value={feedback.feedback}
              onChange={(e) =>
                setFeedback({ ...feedback, feedback: e.target.value })
              }
              rows={4}
            />
          </div>
        </form>
        <DialogFooter>
          <Button
            size="sm"
            onClick={() => handleReject(feedback.post, feedback)}
          >
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
