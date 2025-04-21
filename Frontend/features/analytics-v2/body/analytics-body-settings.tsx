"use client"

import { Button } from "@/components/ui/button"
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
} from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

const formSchema = z.object({
  postRange: z.object({
    min: z.number(),
    max: z.number(),
  }),
  commentRange: z.object({
    min: z.number().min(0).max(100),
    max: z.number().min(0).max(100),
  }),
  likeRange: z.object({
    min: z.number().min(0).max(100),
    max: z.number().min(0).max(100),
  }),
  retweetRange: z.object({
    min: z.number().min(0).max(100),
    max: z.number().min(0).max(100),
  }),
})

export default function AnalyticsBodySettings() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      postRange: {
        min: 10,
        max: 50,
      },
      commentRange: {
        min: 10,
        max: 50,
      },
      likeRange: {
        min: 10,
        max: 50,
      },
      retweetRange: {
        min: 10,
        max: 50,
      },
    },
  })

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    console.log(data)
  }

  return (
    <div className="col-span-5 py-5">
      <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-4 h-fit">
        <div className="flex items-center gap-4">
          <h1 className="text-md font-semibold">Agent Sensitivity</h1>
        </div>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="postRange"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
                  <div className="flex flex-col gap-1">
                    <FormLabel>Post Range</FormLabel>
                    <FormDescription>
                      The range of posts the agent can create per hour
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                      hoverPreview={true}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="commentRange"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
                  <div className="flex flex-col gap-1">
                    <FormLabel>Comment Range</FormLabel>
                    <FormDescription>
                      The range of comments the agent can create per hour
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                      hoverPreview={true}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="likeRange"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
                  <div className="flex flex-col gap-1">
                    <FormLabel>Like Range</FormLabel>
                    <FormDescription>
                      The range of likes the agent can create per hour
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                      hoverPreview={true}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="retweetRange"
              render={({ field }) => (
                <FormItem className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
                  <div className="flex flex-col gap-1">
                    <FormLabel>Retweet Range</FormLabel>
                    <FormDescription>
                      The range of retweets the agent can create per hour
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Slider
                      value={[field.value.min, field.value.max]}
                      twoThumbs
                      min={1}
                      max={100}
                      previewValues
                      onValueChange={(values) =>
                        field.onChange({ min: values[0], max: values[1] })
                      }
                      hoverPreview={true}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="flex items-center gap-2">
              <Button
                type="submit"
                size="sm"
                onClick={form.handleSubmit(onSubmit)}
                disabled={!form.formState.isValid || !form.formState.isDirty}
              >
                Save Changes
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => form.reset()}
                disabled={!form.formState.isDirty}
              >
                Reset
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  )
}
