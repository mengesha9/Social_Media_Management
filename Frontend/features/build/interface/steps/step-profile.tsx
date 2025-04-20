import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAgentBuild } from "@/context/build/agent-build-provider"
import { profileSchema } from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import InputCollection from "./inputs/input-collection"
import InputContent from "./inputs/input-content"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepProfile() {
  const { setFormData, setStep, formData, handleUpdateCompletionProgress } =
    useAgentBuild()

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: formData.name || "",
      bio: formData.bio || [],
      adjectives: formData.adjectives || [],
      systemPrompt: formData.systemPrompt || "",
      postExamples: formData.postExamples || [],
      messageExamples:
        formData.messageExamples.length > 0
          ? formData.messageExamples
          : [
              {
                user: "community_member",
                content: { text: "" },
              },
            ],
    },
  })

  const onSubmit = (data: z.infer<typeof profileSchema>) => {
    setFormData((prev) => ({
      ...prev,
      name: data.name,
      bio: data.bio,
      systemPrompt: data.systemPrompt,
      adjectives: data.adjectives,
      postExamples: data.postExamples,
      messageExamples: data.messageExamples,
    }))

    handleUpdateCompletionProgress("profile", true)

    setStep(4)
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={3} />
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} id="profile-form">
            <StepWrapperInner>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Agent Name"
                      description="The name of your agent"
                      required
                    >
                      <FormControl>
                        <Input {...field} className="w-full" />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Agent Biography"
                      description="Help bring your agent to life by describing their background, location, hobbies, and interests as if they were a real person"
                      required
                    >
                      <InputCollection
                        field={field}
                        placeholder="Enter biography"
                        buttonText="Add Biography"
                      />
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="adjectives"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Adjectives"
                      description="Add personality traits that define your agent's character (e.g., friendly, witty, professional)"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter adjectives"
                          buttonText="Add Adjective"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="systemPrompt"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Agent Role & Purpose"
                      description="Describe what this agent does and how it will help users - this guides the agent's behavior"
                      required
                    >
                      <FormControl>
                        <Textarea {...field} rows={4} />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="postExamples"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Example Posts"
                      description="Add sample posts that showcase your agent's voice and style - these help train your agent to write similar content"
                      required
                    >
                      <FormControl>
                        <InputCollection
                          field={field}
                          placeholder="Enter post example"
                          buttonText="Add Post Example"
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="messageExamples"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Message Examples"
                      description="Provide examples of how your agent would respond to different user messages - this helps establish your agent's conversational style"
                      required
                    >
                      <FormControl>
                        <InputContent
                          field={{
                            value: field.value,
                            onChange: field.onChange,
                          }}
                        />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
          </form>
        </Form>
      </StepWrapperInner>
      <div className="flex justify-end">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => form.reset(formData)}
            disabled={!form.formState.isDirty}
          >
            Reset
          </Button>
          <Button
            size="sm"
            type="submit"
            form="profile-form"
            disabled={!form.formState.isValid}
          >
            Next
          </Button>
        </div>
      </div>
    </StepWrapper>
  )
}
