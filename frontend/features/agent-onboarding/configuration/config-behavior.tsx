"use client"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Form,
  FormLabel,
  FormItem,
  FormField,
  FormControl,
  FormMessage,
} from "@/components/ui/form"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { useForm } from "react-hook-form"
import { configBehaviorSchema } from "@/schemas/onboarding/config-schemas"
import { useConfig } from "./config-provider"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MessageSquarePlusIcon,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

export default function ConfigBehavior({
  defaultValues,
}: {
  defaultValues: z.infer<typeof configBehaviorSchema>
}) {
  const { handleInputChange, handleSetFormStep } = useConfig()

  const form = useForm({
    defaultValues,
    resolver: zodResolver(configBehaviorSchema),
  })

  const onSubmit = async (data: z.infer<typeof configBehaviorSchema>) => {
    handleSetFormStep(2)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Behavior</h2>
          <p className="text-muted-foreground text-sm">
            Configure the behavior limits of your Persona.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(0)}>
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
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
      <Form {...form}>
        <form
          className="grid grid-cols-2 gap-4"
          id="target-form"
          // @ts-ignore - we can safely ignore this because we are using the form prop
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <div className="flex flex-col gap-2 rounded-md border p-4">
            <h2 className="flex items-center gap-2 text-lg font-medium">
              <MessageSquarePlusIcon className="size-6" />
              Posting
            </h2>
            <FormField
              control={form.control}
              name="POST_BEHAVIOR"
              render={({ field }) => (
                <FormItem className="space-y-3">
                  <FormLabel>Notify me about...</FormLabel>
                  <FormControl>
                    <RadioGroup
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      className="flex flex-col"
                    >
                      <FormItem className="flex items-center gap-3">
                        <FormControl>
                          <RadioGroupItem value="all" />
                        </FormControl>
                        <FormLabel className="font-normal">
                          All new posts
                        </FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center gap-3">
                        <FormControl>
                          <RadioGroupItem value="mentions" />
                        </FormControl>
                        <FormLabel className="font-normal">
                          Direct messages and mentions
                        </FormLabel>
                      </FormItem>
                      <FormItem className="flex items-center gap-3">
                        <FormControl>
                          <RadioGroupItem value="none" />
                        </FormControl>
                        <FormLabel className="font-normal">Nothing</FormLabel>
                      </FormItem>
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </form>
      </Form>
    </div>
  )
}
