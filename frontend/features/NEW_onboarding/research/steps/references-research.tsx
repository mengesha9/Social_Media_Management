"use client"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormMessage,
} from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useResearch } from "../research-provider"
import {
  researchReferencesSchema,
  twitterUsernameSchema,
  websiteSchema,
} from "@/schemas/onboarding/research-schemas"
import ArrayInput from "@/components/ui/array-input"
import { Button } from "@/components/ui/button"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import ResearchFileUpload from "./research-file-upload"

export default function ReferencesResearch({
  defaultValues,
}: {
  defaultValues: z.infer<typeof researchReferencesSchema>
}) {
  const {
    handleInputChange,
    isReviewAvailable,
    handleSetFormStep,
    uploadingFiles,
  } = useResearch()
  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchReferencesSchema),
  })

  const onSubmit = async (data: z.infer<typeof researchReferencesSchema>) => {
    handleSetFormStep(4)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">References</h2>
          <p className="text-muted-foreground text-sm">
            Please provide some references for your persona to learn from.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => handleSetFormStep(2)}
            disabled={uploadingFiles.length > 0}
          >
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          {isReviewAvailable ? (
            <Button
              type="submit"
              form="target-form"
              disabled={uploadingFiles.length > 0}
              loading={form.formState.isSubmitting}
            >
              Save & Continue
              <ChevronRightIcon className="size-4" />
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button disabled={true}>
                    Save & Continue
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>All required fields on all steps must be completed.</p>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
      <Separator className="my-4" />

      <div className="rounded-lg lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          {/* @ts-ignore - we can safely ignore this because we are using the form prop */}
          <form
            className="space-y-4 lg:space-y-6"
            id="target-form"
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <FormField
              control={form.control}
              name="mainTwitterAccount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    If you want your persona to clone your X profile, enter your X handle without the '@'
                    (Optional and should be if you have post history)
                  </FormLabel>
                  <Input
                    {...field}
                    placeholder="LeoDiCaprio"
                    maxLength={28}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "mainTwitterAccount")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="otherTwitterAccounts"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Do you want your persona to take inspiration from any other
                    X accounts? (Enter X handle without the '@').
                  </FormLabel>
                  <ArrayInput
                    placeholder="elonmusk"
                    maxItems={10}
                    maxLength={28}
                    value={field.value}
                    formErrors={form.formState.errors.otherTwitterAccounts}
                    onValueChange={(value) => {
                      handleInputChange(value, "otherTwitterAccounts")
                      field.onChange(value)
                    }}
                    itemValidationSchema={twitterUsernameSchema}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="linkedinUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Would you like your agent to analyze your LinkedIn profile?
                    If so, enter your full LinkedIn profile URL.
                  </FormLabel>
                  <Input
                    {...field}
                    placeholder="https://www.linkedin.com/in/personabysquib"
                    maxLength={255}
                    onBlur={(e) => {
                      handleInputChange(e.target.value, "linkedinUrl")
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="websites"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    What websites do you want your persona to take inspiration
                    from? (Enter website URL)
                  </FormLabel>
                  <ArrayInput
                    placeholder="https://www.personabysquib.com"
                    maxItems={10}
                    displayLikeURLs
                    maxLength={255}
                    value={field.value}
                    formErrors={form.formState.errors.websites}
                    onValueChange={(value) => {
                      handleInputChange(value, "websites")
                      field.onChange(value)
                    }}
                    itemValidationSchema={websiteSchema}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <ResearchFileUpload form={form} />

            <FormField
              control={form.control}
              name="additionalReferencesInfo"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Anything else you would like your Persona to know?
                  </FormLabel>
                  <TextareaWithLimit
                    {...field}
                    className="h-24"
                    placeholder="I love hiking and I'm a big fan of the outdoors..."
                    maxLength={400}
                    onBlur={(e) => {
                      handleInputChange(
                        e.target.value,
                        "additionalReferencesInfo"
                      )
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
      </div>
    </div>
  )
}
