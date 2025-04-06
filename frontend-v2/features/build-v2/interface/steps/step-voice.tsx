import { Checkbox } from "@/components/new-dashboard/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/new-dashboard/ui/form"
import { Button } from "@/components/ui/button"
import { voiceSchema } from "@/new-src/hooks/build/schemas"
import { VoiceSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import InputCollection from "./inputs/input-collection"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepVoice({
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
  mode,
}: {
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<VoiceSchema>) => void
  formData: VoiceSchema
  mode: "build" | "edit"
}) {
  const form = useForm<VoiceSchema>({
    resolver: zodResolver(voiceSchema),
    defaultValues: {
      adjectives: formData.adjectives || [],
      knowledge: formData.knowledge || [],
      topics: formData.topics || [],
      styleAll: formData.styleAll || [],
      stylePost: formData.stylePost || [],
      styleChat: formData.styleChat || [],
      terms: formData.terms || false,
    },
  })

  const onSubmit = (data: VoiceSchema) => {
    updateFormData(data)
    handleNextStep()
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            id="social-form"
            className="flex flex-col gap-6"
          >
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="adjectives"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Adjectives"
                      description="Characteristics that define your agent"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter adjective"
                          buttonText="Add Adjective"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="knowledge"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Knowledge"
                      description="What is your agent aware of?"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter knowledge"
                          buttonText="Add Knowledge"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="topics"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Topics"
                      description="Key topics your agent will engage with"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter topic"
                          buttonText="Add Topic"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="styleAll"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Style"
                      description="How your agent talks in general"
                      note="All Interactions"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter style"
                          buttonText="Add Style"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="stylePost"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Style"
                      description="How your agent talks when writing posts"
                      note="Post"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter style"
                          buttonText="Add Style"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="styleChat"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Style"
                      description="How your agent talks when responding to comments"
                      note="Chat"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter style"
                          buttonText="Add Style"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
            {mode === "build" && (
              <FormField
                control={form.control}
                name="terms"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-row gap-2 items-center">
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                        <FormLabel className="text-gray-800 font-normal">
                          By completing this process, you accept our{" "}
                          <Link
                            href="/terms"
                            className="hover:underline text-gray-950 font-medium"
                          >
                            terms of service
                          </Link>
                        </FormLabel>
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button
          size="sm"
          variant="outline"
          onClick={() => handlePreviousStep()}
        >
          Previous
        </Button>
        <Button
          size="sm"
          onClick={form.handleSubmit(onSubmit)}
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </StepWrapper>
  )
}
