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
      knowledge: formData.knowledge || [],
      lore: formData.lore || [],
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
      knowledge: data.knowledge,
      lore: data.lore,
      topics: data.topics,
      generalStyle: data.generalStyle,
      chatStyle: data.chatStyle,
      postStyle: data.postStyle,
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
                name="knowledge"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Knowledge"
                      description="What specific information, facts, or expertise should your agent possess?"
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
                name="lore"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Lore"
                      description="What background stories, personal history, or fictional elements define your agent's identity?"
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
                name="topics"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Topics"
                      description="What subjects, themes, or areas of interest should your agent be comfortable discussing?"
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
                      description="How should your agent express themselves in all interactions? (e.g., formal, casual, technical)"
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
                      description="How should your agent communicate when creating standalone posts or content?"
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
                      description="How should your agent communicate when directly engaging with users in conversations?"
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
                        className="font-normal text-gray-800 gap-1"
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
