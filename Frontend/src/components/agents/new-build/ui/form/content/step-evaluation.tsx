"use client"

import { useEffect, useState } from "react"

import { HeaderInfo } from "@/hooks/agents/constants"
import useEvaluation from "@/hooks/agents/use-evaluation"
import { formatEvaluationPosts } from "@/hooks/agents/helper"
import {
  CharacterEvaluation,
  EvaluationPost,
  EvaluationPostEdit,
} from "@/hooks/agents/types"

import SectionWrapper from "../section/section-wrapper"
import GridSection from "@/components/layout/grid/grid-section"
import StandardHeader from "@/components/interface/header/standard-header"
import EvaluationCard from "@/components/agents/new-build/ui/form/evaluation/evaluation-card"
import { Button } from "@/components/ui/button"

type StepEvaluationProps = {
  onBack: () => void
  onDeploy: (evaluation: CharacterEvaluation) => Promise<void>
  generatedPosts: EvaluationPost[]
}

export default function StepEvaluation({
  onDeploy,
  onBack,
  generatedPosts,
}: StepEvaluationProps) {
  const [initialPosts, setInitialPosts] = useState<EvaluationPostEdit[]>([])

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

  useEffect(() => {
    console.log("New Posts: ", generatedPosts)
  }, [generatedPosts])

  useEffect(() => {
    if (generatedPosts.length > 0) {
      setInitialPosts(formatEvaluationPosts(generatedPosts))
    } else {
      onBack()
    }
  }, [generatedPosts, onBack])

  const onSubmit = async () => {
    const newAcceptedPosts = approvedPosts.map((post) => ({
      content: post.content,
      tone: post.tone,
      purpose: post.purpose,
      styleTechniques: post.styleTechniques,
    }))

    const newRejectedPosts = rejectedPosts.map((post) => ({
      content: post.content,
      tone: post.tone,
      purpose: post.purpose,
      styleTechniques: post.styleTechniques,
    }))

    const newImprovements = rejectedPosts.map((post) => ({
      post: {
        content: post.content,
        tone: post.tone,
        purpose: post.purpose,
        styleTechniques: post.styleTechniques,
      },
      metadata: getCurrentEvaluation(post)?.metadata || [],
      feedback: getCurrentEvaluation(post)?.feedback || "",
    }))

    const formattedEvaluation: CharacterEvaluation = {
      acceptedPosts: newAcceptedPosts,
      rejectedPosts: newRejectedPosts,
      improvements: newImprovements,
    }

    console.log("Formatted Evaluation: ", formattedEvaluation)

    await onDeploy(formattedEvaluation)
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
              <EvaluationCard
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
