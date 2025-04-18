import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { voiceSchema } from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { z } from "zod"
import InputCollection from "./inputs/input-collection"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepVoice() {
  const { setFormData, setStep, formData, handleUpdateCompletionProgress } =
    useAgentBuild()

  const form = useForm<z.infer<typeof voiceSchema>>({
    resolver: zodResolver(voiceSchema),
    defaultValues: {
      lore: formData.lore || [],
      knowledge: formData.knowledge || [],
      topics: formData.topics || [],
      generalStyle: formData.generalStyle || [],
      chatStyle: formData.chatStyle || [],
      postStyle: formData.postStyle || [],
      terms: false,
    },
  })

  const onSubmit = (data: z.infer<typeof voiceSchema>) => {
    setFormData((prev) => ({
      ...prev,
      lore: data.lore,
      knowledge: data.knowledge,
      topics: data.topics,
      generalStyle: data.generalStyle,
      chatStyle: data.chatStyle,
      postStyle: data.postStyle,
      terms: data.terms,
    }))

    handleUpdateCompletionProgress("voice", true)

    setStep(5)
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={4} />
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            id="social-form"
            className="flex flex-col gap-6"
          >
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="lore"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Lore"
                      description="Characteristics that define your agent"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter lore"
                          buttonText="Add Lore"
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
                name="generalStyle"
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
                name="postStyle"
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
                name="chatStyle"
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
            <FormField
              control={form.control}
              name="terms"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <div className="flex flex-row items-center gap-2">
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        id="terms"
                      />
                      <FormLabel
                        className="font-normal text-gray-800"
                        htmlFor="terms"
                      >
                        By completing this process, you accept our{" "}
                        <Link
                          href="/terms"
                          className="font-medium text-gray-950 hover:underline"
                        >
                          terms of service
                        </Link>
                      </FormLabel>
                    </div>
                  </FormControl>
                </FormItem>
              )}
            />
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex justify-between">
        <Button size="sm" variant="outline" onClick={() => setStep(3)}>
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
