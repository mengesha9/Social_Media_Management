"use client"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { MODEL_PROVIDERS } from "@/constants/build"
import {
    buildStep5Schema,
    fullAgentBuildSchema,
} from "@/schemas/build/build-schemas"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function BuildStep5({
  onComplete,
  handlePreviousStep,
  formData,
}: {
  onComplete: (data: Partial<z.infer<typeof fullAgentBuildSchema>>) => void
  handlePreviousStep: () => void
  formData: z.infer<typeof fullAgentBuildSchema>
}) {
  const form = useForm<z.infer<typeof buildStep5Schema>>({
    resolver: zodResolver(buildStep5Schema),
    defaultValues: {
      modelProvider: formData.modelProvider || "openai",
      postRate: {
        min: formData.postRate.min || 0,
        max: formData.postRate.max || 0,
      },
    },
  })

  const onSubmit = (data: z.infer<typeof buildStep5Schema>) => {
    console.log("Step 5 (data): ", data)
    onComplete({
      modelProvider: data.modelProvider,
      postRate: data.postRate,
    })
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Form {...form}>
        <form
          className="flex w-full flex-col gap-4 rounded-md border p-6"
          onSubmit={form.handleSubmit(onSubmit)}
          id="build-step-5"
        >
          <h1>First build step</h1>
          <FormField
            control={form.control}
            name="modelProvider"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Model Provider</FormLabel>
                <FormControl>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline">
                        {field.value || "Select Model Provider"}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {MODEL_PROVIDERS.map((provider) => (
                        <DropdownMenuItem
                          key={provider}
                          onClick={() => field.onChange(provider)}
                        >
                          {provider}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="postRate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Post Rate</FormLabel>
                <FormControl>
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2">
                      <span>Min</span>
                      <Input
                        type="number"
                        value={field.value.min}
                        min={1}
                        max={100}
                        onChange={(e) =>
                          field.onChange({
                            ...field.value,
                            min: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <span>Max</span>
                      <Input
                        type="number"
                        value={field.value.max}
                        min={1}
                        max={100}
                        onChange={(e) =>
                          field.onChange({
                            ...field.value,
                            max: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={handlePreviousStep}
        >
          Previous
        </Button>
        <Button type="submit" className="w-fit" form="build-step-5">
          Next
        </Button>
      </div>
    </div>
  )
}
