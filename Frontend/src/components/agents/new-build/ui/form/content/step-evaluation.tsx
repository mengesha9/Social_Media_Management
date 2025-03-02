"use client"

import { useState } from "react"

import { HeaderInfo } from "@/hooks/agents/constants"
import useEvaluation from "@/hooks/agents/use-evaluation"
import { formatEvaluationPosts } from "@/hooks/agents/helper"
import { EvalPost, EvaluationResponse } from "@/hooks/agents/types"

import SectionWrapper from "../section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import EvaluationPost from "../evaluation/evaluation-post"
import { Button } from "@/components/ui/button"

type StepEvaluationProps = {
  onBack: () => void
  onDeploy: (evaluation: EvaluationResponse) => Promise<
    | {
        posts: Partial<EvalPost>[]
      }
    | undefined
  >
  generatedPosts: EvalPost[]
}

export default function StepEvaluation({
  onDeploy,
  onBack,
  generatedPosts,
}: StepEvaluationProps) {
  const [initialPosts, setInitialPosts] = useState<EvalPost[]>(
    formatEvaluationPosts(generatedPosts)
  )

  const {
    handleApprove,
    handleReject,
    getCurrentEvaluation,
    getPostStatus,
    approvedPosts,
    rejectedPosts,
    resetEvaluations,
    isDeployable,
    isEvaluations,
  } = useEvaluation()

  const onSubmit = async () => {
    const formattedEvaluation: EvaluationResponse = {
      approvedPosts: approvedPosts.map((post) => ({
        ...post,
      })),
      rejectedPosts: rejectedPosts.map((post) => ({
        ...post,
        evaluation: {
          metadata: getCurrentEvaluation(post)?.metadata || [],
          feedback: getCurrentEvaluation(post)?.feedback || "",
        },
      })),
    }

    const response = await onDeploy(formattedEvaluation)
    if (!response) return

    const formattedNewPosts = formatEvaluationPosts([...response.posts])

    setInitialPosts([...formattedNewPosts])
    resetEvaluations()
  }

  const onReset = () => {
    resetEvaluations()
  }

  return (
    <GridSection columns={3} paddingTop="none" gap="sm" paddingBottom="lg">
      <SectionWrapper gap="md">
        <StandardHeader
          title={HeaderInfo.EVALUATION.title}
          subtitle={HeaderInfo.EVALUATION.subtitle}
          size="xs"
        />
        <SectionWrapper>
          <div className="grid grid-cols-2 gap-4">
            {initialPosts.map((post) => (
              <EvaluationPost
                key={post.id}
                post={post}
                handleApprove={handleApprove}
                handleReject={handleReject}
                getCurrentEvaluation={getCurrentEvaluation}
                status={getPostStatus(post)}
              />
            ))}
          </div>
        </SectionWrapper>
      </SectionWrapper>
      <div className="flex flex-row justify-between">
        <Button variant="outline" onClick={onBack} size="sm" type="button">
          Back
        </Button>
        <div className="flex flex-row gap-2">
          <Button
            variant="outline"
            onClick={onReset}
            size="sm"
            type="button"
            disabled={rejectedPosts.length === 0 && approvedPosts.length === 0}
          >
            Reset
          </Button>
          <Button
            size="sm"
            type="button"
            onClick={onSubmit}
            disabled={!isDeployable && !isEvaluations}
          >
            {isEvaluations ? "Regenerate Posts" : "Deploy Agent"}
          </Button>
        </div>
      </div>
    </GridSection>
  )
}
