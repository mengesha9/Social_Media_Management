"use client"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { researchBasicInformationSchema } from "@/schemas/onboarding/research-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { Building2Icon, ChevronRightIcon, UserIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { getPlatformConfig } from "../../configuration/platform-config"
import PlatformFieldWrapper from "../../configuration/platform-field-wrapper"
import { useResearch } from "../research-provider"

export default function BasicInformationResearch({
  defaultValues,
}: {
  defaultValues: Omit<z.infer<typeof researchBasicInformationSchema>, "personalOrBrand"> & {
    personalOrBrand: "personal" | "brand" | ""
  }
}) {
  const {
    handleInputChange,
    handleSetFormStep,
    markFieldAsTouched,
    shouldHighlightField,
    platform,
  } = useResearch()

  const config = getPlatformConfig(platform)

  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchBasicInformationSchema as any),
  })
  const personalOrBrand = form.watch("personalOrBrand") as "personal" | "brand" | ""
  const isPersonal = personalOrBrand === "personal"

  const onSubmit = async (data: z.infer<typeof researchBasicInformationSchema>) => {
    handleSetFormStep(1)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">{config.basicInformation.title}</h2>
          <p className="text-muted-foreground text-sm">{config.basicInformation.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" form="target-form" loading={form.formState.isSubmitting}>
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>

      <Separator className="my-4" />

      <div className="rounded-lg pb-4 lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-6 lg:space-y-8"
            id="target-form"
            // @ts-ignore - we can safely ignore this because we are using the form prop
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
              <PlatformFieldWrapper fieldName="personalOrBrand" stepName="basicInformation">
                <FormField
                  control={form.control}
                  name="personalOrBrand"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        Is this agent for your personal or your company brand?
                      </FormLabel>
                      <Select
                        onValueChange={(value) => {
                          field.onChange(value)
                          handleInputChange(value, "personalOrBrand")
                        }}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full cursor-pointer">
                            <SelectValue placeholder="Select an option" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="personal">
                            <span className="flex items-center gap-2">
                              <UserIcon className="size-4" /> Personal brand
                            </span>
                          </SelectItem>
                          <SelectItem value="brand">
                            <span className="flex items-center gap-2">
                              <Building2Icon className="size-4" />
                              Company/Business brand
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </PlatformFieldWrapper>
              <PlatformFieldWrapper fieldName="name" stepName="basicInformation">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        What is the name {isPersonal ? "of the person" : "of the business"}?
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onBlur={(e) => {
                            field.onBlur()
                            markFieldAsTouched("name")
                            handleInputChange(e.target.value, "name")
                          }}
                          placeholder={isPersonal ? "John Doe..." : "Acme Inc..."}
                          className={
                            shouldHighlightField("name")
                              ? "border-destructive focus:ring-destructive"
                              : ""
                          }
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </PlatformFieldWrapper>
            </div>
            <PlatformFieldWrapper fieldName="shortDescription" stepName="basicInformation">
              <FormField
                control={form.control}
                name="shortDescription"
                render={({ field }) => {
                  const fieldConfig = config.basicInformation.fields.shortDescription
                  return (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        <span className="flex items-center gap-2">
                          {fieldConfig?.label ||
                            `In 1-3 sentences, what do${isPersonal ? " you" : "es your business"} do?`}
                          <TooltipProvider>
                            <Tooltip delayDuration={0}>
                              <TooltipTrigger asChild>
                                <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                                  ?
                                </span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                              >
                                <div className="space-y-2">
                                  <p>
                                    A concise elevator pitch that your agent will use to introduce{" "}
                                    {isPersonal ? "you" : "your business"}.
                                  </p>
                                  <p className="text-xs">
                                    Keep it clear and focused - this helps your agent understand its
                                    core identity and purpose.
                                  </p>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </span>
                      </FormLabel>
                      <FormControl>
                        <TextareaWithLimit
                          {...field}
                          className={`h-32 ${
                            shouldHighlightField("shortDescription")
                              ? "border-destructive focus:ring-destructive"
                              : ""
                          }`}
                          maxLength={2000}
                          placeholder={
                            fieldConfig?.placeholder ||
                            (isPersonal
                              ? "I'm a software engineer..."
                              : "We build software for small businesses...")
                          }
                          onBlur={(e) => {
                            markFieldAsTouched("shortDescription")
                            handleInputChange(e.target.value, "shortDescription")
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            </PlatformFieldWrapper>

            {isPersonal && (
              <PlatformFieldWrapper fieldName="background" stepName="basicInformation">
                <FormField
                  control={form.control}
                  name="background"
                  render={({ field }) => {
                    const fieldConfig = config.basicInformation.fields.background
                    return (
                      <FormItem>
                        <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                          {fieldConfig?.label || "Briefly, what is your background?"}
                        </FormLabel>
                        <FormControl>
                          <TextareaWithLimit
                            {...field}
                            className={`h-32 ${
                              shouldHighlightField("background")
                                ? "border-destructive focus:ring-destructive"
                                : ""
                            }`}
                            maxLength={2000}
                            placeholder={
                              fieldConfig?.placeholder ||
                              "I grew up in San Francisco and went to Stanford..."
                            }
                            onBlur={(e) => {
                              markFieldAsTouched("background")
                              handleInputChange(e.target.value, "background")
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              </PlatformFieldWrapper>
            )}

            <PlatformFieldWrapper fieldName="serviceDescription" stepName="basicInformation">
              <FormField
                control={form.control}
                name="serviceDescription"
                render={({ field }) => {
                  const fieldConfig = config.basicInformation.fields.serviceDescription
                  return (
                    <FormItem>
                      <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                        <span className="flex items-center gap-2">
                          {fieldConfig?.label ||
                            (isPersonal
                              ? "If applicable, what is the main service or value you offer?"
                              : "What is the main service or value your business offers?")}
                          <TooltipProvider>
                            <Tooltip delayDuration={0}>
                              <TooltipTrigger asChild>
                                <span className="border-muted-foreground/40 hover:border-muted-foreground/60 bg-background hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border text-xs transition-all select-none">
                                  ?
                                </span>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                              >
                                <div className="space-y-2">
                                  <p>
                                    Describe the specific value or service{" "}
                                    {isPersonal ? "you provide" : "your business provides"} to{" "}
                                    {isPersonal ? "clients or customers" : "customers"}.
                                  </p>
                                  <p className="text-xs">
                                    This helps your agent understand what{" "}
                                    {isPersonal ? "you" : "your business"} can offer to others and
                                    how to position {isPersonal ? "yourself" : "your business"} in
                                    conversations.
                                  </p>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </span>
                      </FormLabel>
                      <FormControl>
                        <TextareaWithLimit
                          {...field}
                          className="h-32"
                          maxLength={2000}
                          placeholder={
                            fieldConfig?.placeholder ||
                            (isPersonal
                              ? "I help people with their personal branding..."
                              : "We help small businesses with their marketing...")
                          }
                          onBlur={(e) => {
                            handleInputChange(e.target.value, "serviceDescription")
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            </PlatformFieldWrapper>
            <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2">
              <PlatformFieldWrapper fieldName="location" stepName="basicInformation">
                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => {
                    const fieldConfig = config.basicInformation.fields.location
                    return (
                      <FormItem>
                        <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                          Where
                          {isPersonal ? " are you " : " is your business "}
                          {isPersonal ? "located?" : "headquartered?"}
                        </FormLabel>
                        <FormControl>
                          <Input
                            maxLength={100}
                            {...field}
                            placeholder={fieldConfig?.placeholder || "San Francisco, CA..."}
                            onBlur={(e) => {
                              handleInputChange(e.target.value, "location")
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              </PlatformFieldWrapper>
              <PlatformFieldWrapper fieldName="industry" stepName="basicInformation">
                <FormField
                  control={form.control}
                  name="industry"
                  render={({ field }) => {
                    const fieldConfig = config.basicInformation.fields.industry
                    return (
                      <FormItem>
                        <FormLabel className="flex items-start sm:min-h-[2rem] md:min-h-[2rem]">
                          What is the main industry
                          {isPersonal ? " you are " : " your business "}
                          {isPersonal ? "in?" : "operates?"}
                        </FormLabel>
                        <FormControl>
                          <Input
                            maxLength={100}
                            {...field}
                            placeholder={fieldConfig?.placeholder || "Medical technology..."}
                            onBlur={(e) => {
                              handleInputChange(e.target.value, "industry")
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              </PlatformFieldWrapper>
            </div>
          </form>
        </Form>
      </div>
      <div className="mt-2 flex items-center justify-start gap-2 sm:justify-end">
        <Button type="submit" form="target-form" loading={form.formState.isSubmitting}>
          Save & Continue
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}
