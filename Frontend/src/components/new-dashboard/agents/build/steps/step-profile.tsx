import {
  Form,
  FormControl,
  FormField,
  FormItem,
} from "@/components/new-dashboard/ui/form"
import { Input } from "@/components/new-dashboard/ui/input"
import { Textarea } from "@/components/new-dashboard/ui/textarea"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { profileSchema } from "@/new-src/hooks/build/schemas"
import { ProfileSchema } from "@/new-src/hooks/build/types"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { BuildStep, NavigationItem } from "../build-content"
import InputCollection from "./inputs/input-collection"
import InputContent from "./inputs/input-content"
import FormItemWrapper from "./ui/form-item-wrapper"
import StepHeader from "./ui/step-header"
import StepWrapper, { StepWrapperInner } from "./ui/step-wrapper"

export default function StepProfile({
  mode,
  currentStepData,
  handlePreviousStep,
  handleNextStep,
  updateFormData,
  formData,
}: {
  mode: "build" | "edit"
  currentStepData: NavigationItem
  handlePreviousStep: (step?: BuildStep) => void
  handleNextStep: (step?: BuildStep) => void
  updateFormData: (data: Partial<ProfileSchema>) => void
  formData: ProfileSchema
}) {
  const form = useForm<ProfileSchema>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: formData.name || "",
      bio: formData.bio || [],
      system: formData.system || "",
      lore: formData.lore || [],
      postExamples: formData.postExamples || [],
      messageExamples:
        formData.messageExamples.length > 0
          ? formData.messageExamples
          : [
              {
                user: "",
                content: "",
              },
            ],
    },
  })

  const onSubmit = (data: ProfileSchema) => {
    updateFormData(data)
    handleNextStep()
  }

  return (
    <StepWrapper>
      <StepWrapperInner type="wrapper">
        <StepHeader currentStepData={currentStepData} />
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
                name="system"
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
                name="lore"
                render={({ field }) => (
                  <FormItem>
                    <FormItemWrapper
                      label="Agent History & Achievements"
                      description="What professional or personal accomplishments has your agent achieved? Awards won? Certifications?"
                      required
                    >
                      <InputCollection
                        field={field}
                        placeholder="Enter lore"
                        buttonText="Add Lore"
                      />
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
                        <InputContent field={field} />
                      </FormControl>
                    </FormItemWrapper>
                  </FormItem>
                )}
              />
            </StepWrapperInner>
          </form>
        </Form>
      </StepWrapperInner>
      <div
        className={cn(
          "flex",
          mode === "edit" ? "justify-between" : "justify-end"
        )}
      >
        {mode === "edit" && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => handlePreviousStep("social")}
          >
            Previous
          </Button>
        )}
        <Button
          size="sm"
          type="submit"
          form="profile-form"
          disabled={!form.formState.isValid}
        >
          Next
        </Button>
      </div>
    </StepWrapper>
  )
}
