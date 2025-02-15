import React from "react"
import { z } from "zod"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import EvaluationCard from "@/components/interface/card/evaluation/evaluation-card"

export const defaultMetaData = [
  "Tone",
  "Purpose",
  "Message Point",
  "Style",
  "Triggers",
  "Structure",
  "Characteristics",
  "Persuasion",
]

export const evaluationArraySchema = z.object({
  posts: z.array(
    z.object({
      postId: z.number(),
      postContent: z.string(),
      status: z.enum(["pending", "accepted", "declined"]),
      metaData: z.array(z.string()),
      evaluationPrompt: z.string(),
      tone: z.string().optional(),
      purpose: z.string().optional(),
      styleTechniques: z.array(z.string()).optional(),
    })
  ),
})

const evaluationData = [
  {
    postId: 1001,
    postContent:
      "Looking to elevate your brand's online presence? I can handle your social media strategy so you can focus on what matters most—your business. Contact me to get started today.",
  },
  {
    postId: 1002,
    postContent:
      "My strategies are designed to transform how businesses connect with their audience. Let's make your brand the next success story.",
  },
  {
    postId: 1003,
    postContent:
      "Struggling with social media engagement? Post consistently, use trending hashtags, and interact with your audience. Need help crafting a plan? Let's work together.",
  },
  {
    postId: 1004,
    postContent:
      "Your audience is waiting. Ready to boost your reach with impactful content? Reach out to schedule a consultation and take the next step.",
  },
]

const DialogEvaluation = ({
  isOpen,
  toggleOpen,
  onCompleteEvaluation,
}: {
  isOpen: boolean
  toggleOpen: () => void
  onCompleteEvaluation: () => void
}) => {
  const onSubmitEvaluation = (
    values: z.infer<typeof evaluationArraySchema>
  ) => {
    console.log("Values: ", values)
    // TODO: Call onCompleteEvaluation
    if (true) {
      onCompleteEvaluation()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={toggleOpen}>
      <DialogTitle className="hidden">Evaluation</DialogTitle>
      <DialogDescription className="hidden">
        This is the evaluation dialog
      </DialogDescription>
      <DialogContent className="flex flex-col max-w-screen-lg">
        <h3 className="text-xl font-semibold">Evaluation</h3>
        <p className="text-sm text-gray-500">This is the evaluation dialog</p>
        <EvaluationCard
          defaultValues={{
            posts: evaluationData.map((post) => ({
              postId: post.postId,
              postContent: post.postContent,
              status: "pending",
              metaData: [],
              evaluationPrompt: "",
            })),
          }}
          onSubmitEvaluation={onSubmitEvaluation}
        />
      </DialogContent>
    </Dialog>
  )
}

export default DialogEvaluation
