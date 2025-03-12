"use client"

import { useEffect } from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import {
  EvaluationPostEdit,
  EvaluationPostEditFeedback,
} from "@/hooks/agents/types"
import { evaluationSchema } from "@/hooks/agents/zod"

import {
  Dialog,
  DialogHeader,
  DialogContent,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Form, FormField } from "@/components/ui/form"
import EvaluationContent from "@/components/agents/new-build/ui/form/evaluation/evaluation-content"
import FieldBadges from "@/components/agents/new-build/ui/form/field/field-badges"
import FieldInput from "@/components/agents/new-build/ui/form/field/field-input"
import Separator from "@/components/interface/separator/separator"
import { Button } from "@/components/ui/button"

type EvaluationDialogProps = {
  post: EvaluationPostEdit
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  handleReject: (
    post: EvaluationPostEdit,
    evaluation: EvaluationPostEditFeedback
  ) => void
  getCurrentEvaluation: (
    post: EvaluationPostEdit
  ) => EvaluationPostEditFeedback | undefined
}

export default function EvaluationDialog({
  post,
  isOpen,
  onOpenChange,
  handleReject,
  getCurrentEvaluation,
}: EvaluationDialogProps) {
  const form = useForm<z.infer<typeof evaluationSchema>>({
    resolver: zodResolver(evaluationSchema),
    defaultValues: {
      metadata: [],
      feedback: "",
    },
  })

  useEffect(() => {
    if (isOpen) {
      const currentEvaluation = getCurrentEvaluation(post)
      if (currentEvaluation) {
        form.reset({
          metadata: currentEvaluation.metadata,
          feedback: currentEvaluation.feedback,
        })
      } else {
        form.reset({
          metadata: [],
          feedback: "",
        })
      }
    }
  }, [isOpen, form, getCurrentEvaluation, post])

  const onSubmit = (data: z.infer<typeof evaluationSchema>) => {
    handleReject(post, {
      id: post.id,
      metadata: data.metadata,
      feedback: data.feedback,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Post Evaluation</DialogTitle>
          <DialogDescription className="hidden">
            Provide feedback on the post to help the agent improve.
          </DialogDescription>
        </DialogHeader>
        <Separator />
        <EvaluationContent post={post} buttons={false} />
        <Separator />
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="metadata"
              render={({ field }) => (
                <FieldBadges
                  label="What could be improved?"
                  required={true}
                  options={[
                    "Tone",
                    "Writing Style",
                    "Content Length",
                    "Topic Focus",
                    "Personality",
                    "Engagement Style",
                  ]}
                  values={field.value}
                  onAdd={(value) => field.onChange([...field.value, value])}
                  onRemove={(value) =>
                    field.onChange(field.value.filter((v) => v !== value))
                  }
                  direction="column"
                />
              )}
            />
            <FormField
              control={form.control}
              name="feedback"
              render={({ field }) => (
                <FieldInput
                  label="What specific changes would you like?"
                  required={true}
                  value={field.value}
                  onChange={(value) => field.onChange(value)}
                  type="textarea"
                  direction="column"
                />
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <div className="flex flex-row justify-between w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              size="sm"
            >
              Cancel
            </Button>
            <Button
              form="evaluation-form"
              size="sm"
              onClick={form.handleSubmit(onSubmit)}
            >
              Submit Feedback
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
