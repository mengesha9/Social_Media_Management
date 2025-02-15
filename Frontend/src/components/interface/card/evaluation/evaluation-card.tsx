import React from "react"
import { z } from "zod"
import { useForm } from "react-hook-form"

import { zodResolver } from "@hookform/resolvers/zod"

import { CheckIcon, XMarkIcon } from "@heroicons/react/24/outline"

import { evaluationArraySchema } from "@/features/agents/components/evaluation/dialog-evaluation"

import { Form } from "@/components/ui/form"
import { Button } from "@/components/ui/button"
import EvaluationConfig from "@/components/interface/card/evaluation/evaluation-config"

const EvaluationCard = ({
  defaultValues,
  onSubmitEvaluation,
}: {
  defaultValues: z.infer<typeof evaluationArraySchema>
  onSubmitEvaluation: (values: z.infer<typeof evaluationArraySchema>) => void
}) => {
  const evalForm = useForm<z.infer<typeof evaluationArraySchema>>({
    resolver: zodResolver(evaluationArraySchema),
    defaultValues: defaultValues,
  })

  const isEvaluationComplete = evalForm
    .watch("posts")
    .every((post) => post.status === "accepted" || post.status === "declined")

  const isEvaluationDone = evalForm
    .watch("posts")
    .every((post) => post.status === "accepted")

  const onFinishEvaluation = (
    values: z.infer<typeof evaluationArraySchema>
  ) => {
    console.log("Values: ", values)

    if (isEvaluationDone) {
      onSubmitEvaluation(values)
    } else {
      console.log("Evaluation is not complete")
      // TODO: Prompt to display new posts after evaluation
    }
  }

  return (
    <>
      <Form {...evalForm}>
        <form className="grid grid-cols-2 gap-4">
          {evalForm.watch("posts").map((post, index) => (
            <div
              key={index}
              className="flex flex-col justify-between gap-4 p-4 rounded-md border border-gray-200"
            >
              <p className="text-sm text-gray-500">{post.postContent}</p>
              <div className="flex flex-col gap-4">
                {post.status === "declined" && (
                  <EvaluationConfig index={index} control={evalForm.control} />
                )}
                <div className="flex flex-row gap-2 justify-end">
                  <Button
                    variant="outline"
                    size="icon-sm"
                    type="button"
                    onClick={() => {
                      evalForm.setValue(`posts.${index}.status`, "declined")
                    }}
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-sm"
                    type="button"
                    onClick={() => {
                      evalForm.setValue(`posts.${index}.status`, "accepted")
                    }}
                  >
                    <CheckIcon className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </form>
        {isEvaluationComplete && (
          <div className="flex flex-row gap-2 justify-end">
            <Button
              type="submit"
              size="sm"
              onClick={evalForm.handleSubmit(onFinishEvaluation)}
            >
              {isEvaluationDone ? "Submit" : "Next"}
            </Button>
          </div>
        )}
      </Form>
    </>
  )
}

export default EvaluationCard
