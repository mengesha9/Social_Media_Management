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
import { useEffect } from "react"

export default function StepProfile() {
  const { setFormData, setStep, formData, handleUpdateCompletionProgress } =
    useAgentBuild()

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    mode: "onChange",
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

  useEffect(() => {
    if (formData.systemPrompt) {
      setFormData((prev) => ({
        ...prev,
        systemPrompt: formData.systemPrompt,
      }))
    }
  }, [formData.systemPrompt, setFormData])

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
                      description="The name of the agent"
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
                      description="If your agent were a person, what would they do? Where would they live? Hobbies? Interests?"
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
                name="systemPrompt"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Agent Role & Purpose"
                      description="What is the role of this agent? What is the purpose of this agent?"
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
                name="adjectives"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Adjectives"
                      description="What are some adjectives that describe your agent?"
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
                name="postExamples"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Example Posts"
                      description="What are some posts your agent would write?"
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
                      description="What are some messages your agent would send based on the user?"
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
            onClick={form.handleSubmit(onSubmit)}
            disabled={!form.formState.isValid}
          >
            Next
          </Button>
        </div>
      </div>
    </StepWrapper>
  )
}
