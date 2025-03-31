import React, { useState } from "react"
import { z } from "zod"

import Card from "@/components/interface/card/card"
import SectionLayout from "@/components/layout/section-layout"
import StandardHeader from "@/components/interface/header/standard-header"
import { Button } from "@/components/ui/button"
import { evaluationArraySchema } from "@/features/agents/components/evaluation/dialog-evaluation"
import AgentLoading from "@/components/agents/build/loading-states/agent-loading"

interface EvaluationPost {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

interface StepEvalProps {
  onPrevious: () => void
  onUpdateData: (values: z.infer<typeof evaluationArraySchema>) => void
  onCancel: () => void
  mode: "build" | "modify"
  isLastStep: boolean
  evaluationPosts: EvaluationPost[]
  isLoadingPosts?: boolean
  onApprovePost: (index: number) => void
  onRejectPost: (index: number) => void
  approvedPosts: number[]
  rejectedPostsVisible: Set<number>
  postFeedback: {
    [key: number]: {
      metadata: string[]
      feedback: string
    }
  }
  setPostFeedback: React.Dispatch<
    React.SetStateAction<{
      [key: number]: {
        metadata: string[]
        feedback: string
      }
    }>
  >
}

const metadataOptions = [
  "Tone",
  "Writing Style",
  "Content Length",
  "Topic Focus",
  "Personality",
  "Engagement Style",
]

const StepEval = ({
  onPrevious,
  onUpdateData,
  onCancel,
  evaluationPosts,
  isLoadingPosts = false,
  onApprovePost,
  onRejectPost,
  approvedPosts,
  rejectedPostsVisible,
  postFeedback,
  setPostFeedback,
}: StepEvalProps) => {
  const [isDeploying, setIsDeploying] = useState(false)

  const getButtonState = () => {
    const hasRejectedPosts = Object.keys(postFeedback).length > 0
    const allPostsApproved =
      approvedPosts.length === evaluationPosts.length &&
      evaluationPosts.length > 0
    const hasIncompleteRejectionFeedback =
      hasRejectedPosts &&
      Object.values(postFeedback).some(
        (feedback) => !feedback.metadata.length || !feedback.feedback.trim()
      )

    return {
      disabled:
        evaluationPosts.length === 0 ||
        isDeploying ||
        (hasRejectedPosts ? hasIncompleteRejectionFeedback : !allPostsApproved),
      text: hasRejectedPosts
        ? "Regenerate"
        : isDeploying
          ? "Deploying..."
          : "Deploy Agent",
    }
  }

  const onSubmitEvaluation = () => {
    if (isDeploying) return
    setIsDeploying(true)

    const values: z.infer<typeof evaluationArraySchema> = {
      posts: evaluationPosts.map((post, index) => ({
        postId: index,
        postContent: post.content,
        status: approvedPosts.includes(index)
          ? ("accepted" as const)
          : rejectedPostsVisible.has(index)
            ? ("declined" as const)
            : ("pending" as const),
        metaData: postFeedback[index]?.metadata || [],
        evaluationPrompt: postFeedback[index]?.feedback || "",
        tone: post.tone,
        purpose: post.purpose,
        styleTechniques: post.styleTechniques || [],
      })),
    }
    onUpdateData(values)
  }

  return (
    <SectionLayout
      flexDirection="column"
      gap="md"
      horizontalPadding="none"
      paddingBottom="md"
    >
      {isLoadingPosts ? (
        <Card className="h-full">
          <StandardHeader
            title="Evaluate Generated Posts"
            subtitle="Review and provide feedback on the following posts to ensure they match your brand"
            size="xs"
          />
          <AgentLoading
            loadingProgress={70}
            loadingStatus="Generating sample posts..."
            type="posts"
          />
        </Card>
      ) : (
        <>
          <Card className="h-full">
            <StandardHeader
              title="Evaluate Generated Posts"
              subtitle="Review and provide feedback on the following posts to ensure they match your brand"
              size="xs"
            />
            <Card className="border-none">
              <div className="grid grid-cols-2 gap-6 mb-6">
                {evaluationPosts.map((post, index) => (
                  <div key={index} className="relative">
                    <div className="p-4 border rounded-lg bg-card">
                      <p className="font-medium mb-3">{post.content}</p>
                      <div className="text-sm text-muted-foreground space-y-1 mb-4">
                        <p>
                          <span className="font-medium">Tone:</span> {post.tone}
                        </p>
                        <p>
                          <span className="font-medium">Purpose:</span>{" "}
                          {post.purpose}
                        </p>
                        {/* TODO: If the style is too long, only show the first one or summarise - sometimes the text is way too long */}
                        <p>
                          <span className="font-medium">Style:</span>{" "}
                          {post.styleTechniques.slice(0, 2).join(", ")}
                        </p>
                      </div>
                      <div className="flex justify-start gap-2">
                        <Button
                          size="sm"
                          onClick={() => onApprovePost(index)}
                          variant={
                            approvedPosts.includes(index)
                              ? "primary"
                              : "outline"
                          }
                          className={
                            approvedPosts.includes(index)
                              ? "hover:bg-primary/90 transition-colors"
                              : "hover:bg-primary hover:text-primary-foreground transition-colors"
                          }
                        >
                          {approvedPosts.includes(index)
                            ? "Approved"
                            : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant={
                            rejectedPostsVisible.has(index)
                              ? "destructive"
                              : "outline"
                          }
                          onClick={() => onRejectPost(index)}
                          className={`hover:bg-destructive hover:text-destructive-foreground transition-colors ${
                            approvedPosts.includes(index) ? "opacity-50" : ""
                          }`}
                        >
                          Reject
                        </Button>
                      </div>
                      {rejectedPostsVisible.has(index) && (
                        <div className="mt-4 space-y-4 border-t pt-4">
                          <div>
                            <h3 className="text-sm font-medium mb-2">
                              What could be improved?
                              <span className="text-red-500">*</span>
                            </h3>
                            <div className="flex flex-wrap gap-1.5">
                              {metadataOptions.map((option) => (
                                <button
                                  key={option}
                                  onClick={() => {
                                    const currentFeedback = postFeedback[
                                      index
                                    ] || {
                                      metadata: [],
                                      feedback: "",
                                    }
                                    const newMetadata =
                                      currentFeedback.metadata.includes(option)
                                        ? currentFeedback.metadata.filter(
                                            (item) => item !== option
                                          )
                                        : [...currentFeedback.metadata, option]
                                    setPostFeedback({
                                      ...postFeedback,
                                      [index]: {
                                        ...currentFeedback,
                                        metadata: newMetadata,
                                      },
                                    })
                                  }}
                                  className={`px-2 py-1 rounded-md text-xs transition-colors hover:bg-primary/20 ${
                                    postFeedback[index]?.metadata.includes(
                                      option
                                    )
                                      ? "bg-primary/90 text-primary-foreground"
                                      : "bg-secondary/80 text-secondary-foreground hover:bg-secondary/80"
                                  }`}
                                >
                                  {option}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <h3 className="text-sm font-medium mb-2">
                              What specific changes would you like?
                              <span className="text-red-500">*</span>
                            </h3>
                            <textarea
                              value={postFeedback[index]?.feedback || ""}
                              onChange={(e) => {
                                const currentFeedback = postFeedback[index] || {
                                  metadata: [],
                                  feedback: "",
                                }
                                setPostFeedback({
                                  ...postFeedback,
                                  [index]: {
                                    ...currentFeedback,
                                    feedback: e.target.value,
                                  },
                                })
                              }}
                              className="w-full h-24 p-2 text-sm rounded-md border bg-background"
                              placeholder="Please provide specific feedback..."
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </Card>
          <div className="flex justify-between">
            <Button size="sm" variant="outline" onClick={onPrevious}>
              Previous
            </Button>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={onSubmitEvaluation}
                disabled={getButtonState().disabled}
              >
                {getButtonState().text}
              </Button>
            </div>
          </div>
        </>
      )}
    </SectionLayout>
  )
}

export default StepEval
