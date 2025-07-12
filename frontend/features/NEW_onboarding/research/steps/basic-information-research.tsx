"use client"
import { useForm } from "react-hook-form"
import { researchBasicInformationSchema } from "@/schemas/onboarding/research-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import { z } from "zod"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Building2Icon, ChevronRightIcon, UserIcon } from "lucide-react"
import TextareaWithLimit from "@/components/ui/textarea-with-limit"
import { useResearch } from "../research-provider"
import { Button } from "@/components/ui/button"

export default function BasicInformationResearch({
  defaultValues,
}: {
  defaultValues: Omit<
    z.infer<typeof researchBasicInformationSchema>,
    "personalOrBrand"
  > & { personalOrBrand: "personal" | "brand" | "" }
}) {
  const { handleInputChange, handleSetFormStep, markFieldAsTouched, shouldHighlightField } = useResearch()

  const form = useForm({
    defaultValues,
    resolver: zodResolver(researchBasicInformationSchema),
  })
  const personalOrBrand = form.watch("personalOrBrand") as
    | "personal"
    | "brand"
    | ""
  const isPersonal = personalOrBrand === "personal"

  const onSubmit = async (
    data: z.infer<typeof researchBasicInformationSchema>
  ) => {
    handleSetFormStep(1)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Basic Information</h2>
          <p className="text-muted-foreground text-sm">
            Please provide some basic information about yourself and your
            company.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            form="target-form"
            loading={form.formState.isSubmitting}
          >
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>

      <Separator className="my-4" />

      <div className="rounded-lg lg:border lg:p-4 lg:pb-8">
        <Form {...form}>
          <form
            className="space-y-4 lg:space-y-6"
            id="target-form"
            // @ts-ignore - we can safely ignore this because we are using the form prop
            onSubmit={form.handleSubmit(onSubmit)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
              }
            }}
          >
            <div className="grid grid-cols-2 items-start gap-6">
              <FormField
                control={form.control}
                name="personalOrBrand"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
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
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      What is the name{" "}
                      {isPersonal ? "of the person" : "of the business"}?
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
            </div>
            <FormField
              control={form.control}
              name="shortDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    In 1-3 sentences, what do
                    {isPersonal ? " you" : "es your business"} do?
                  </FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      className={`h-32 ${
                        shouldHighlightField("shortDescription") 
                          ? "border-destructive focus:ring-destructive" 
                          : ""
                      }`}
                      maxLength={400}
                      placeholder={
                        isPersonal
                          ? "I'm a software engineer..."
                          : "We build software for small businesses..."
                      }
                      onBlur={(e) => {
                        markFieldAsTouched("shortDescription")
                        handleInputChange(e.target.value, "shortDescription")
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {isPersonal && (
              <FormField
                control={form.control}
                name="background"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Briefly, what is your background?</FormLabel>
                    <FormControl>
                      <TextareaWithLimit
                        {...field}
                        className={`h-32 ${
                          shouldHighlightField("background") 
                            ? "border-destructive focus:ring-destructive" 
                            : ""
                        }`}
                        maxLength={400}
                        placeholder={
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
                )}
              />
            )}

            <FormField
              control={form.control}
              name="serviceDescription"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {isPersonal
                      ? "If applicable, what is the main service or value you offer?"
                      : "What is the main service or value your business offers?"}
                  </FormLabel>
                  <FormControl>
                    <TextareaWithLimit
                      {...field}
                      className="h-32"
                      maxLength={400}
                      placeholder={
                        isPersonal
                          ? "I help people with their personal branding..."
                          : "We help small businesses with their marketing..."
                      }
                      onBlur={(e) => {
                        handleInputChange(e.target.value, "serviceDescription")
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 items-start gap-6">
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Where
                      {isPersonal ? " are you " : " is your business "}
                      {isPersonal ? "located?" : "headquartered?"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        maxLength={100}
                        {...field}
                        placeholder="San Francisco, CA..."
                        onBlur={(e) => {
                          handleInputChange(e.target.value, "location")
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="industry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      What is the main industry
                      {isPersonal ? " you are " : " your business "}
                      {isPersonal ? "in?" : "operates?"}
                    </FormLabel>
                    <FormControl>
                      <Input
                        maxLength={100}
                        {...field}
                        placeholder="Medical technology..."
                        onBlur={(e) => {
                          handleInputChange(e.target.value, "industry")
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}
