"use client"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { cn } from "@/utils/ui/utils"
import { zodResolver } from "@hookform/resolvers/zod"
import { format } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"

const formSchema = z.object({
  postRange: z.object({
    min: z.number(),
    max: z.number(),
  }),
})

export default function AnalyticsBodySettings() {
  const {
    activityFilter,
    handleActivityFilterChange,
    activityDateRange,
    setActivityDateRange,
  } = useAgentAnalytics()
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      postRange: {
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
      <div className="flex h-fit flex-col gap-6 rounded-md border border-gray-200 p-4">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <h1 className="text-md font-semibold">Activity Filter</h1>
          </div>
          <div className="flex flex-col gap-4 rounded-md border border-gray-200 p-4">
            <div className="flex items-center gap-3">
              <Switch
                checked={activityFilter === "approved"}
                onCheckedChange={() => handleActivityFilterChange("approved")}
              />
              <p className="text-sm leading-none font-medium">Approved</p>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={activityFilter === "rejected"}
                onCheckedChange={() => handleActivityFilterChange("rejected")}
              />
              <p className="text-sm leading-none font-medium">Rejected</p>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={activityFilter === "pending"}
                onCheckedChange={() => handleActivityFilterChange("pending")}
              />
              <p className="text-sm leading-none font-medium">Pending</p>
            </div>
            <div className="flex flex-col gap-3 mt-2">
              <p className="text-sm leading-none font-medium">Date Range</p>
              <div className="grid gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="date"
                      variant={"outline"}
                      className={cn(
                        "w-[300px] justify-start items-center text-left font-normal pl-3",
                        !activityDateRange && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="w-3 h-3" />
                      {activityDateRange?.from ? (
                        activityDateRange.to ? (
                          <>
                            {format(activityDateRange.from, "LLL dd, y")} -{" "}
                            {format(activityDateRange.to, "LLL dd, y")}
                          </>
                        ) : (
                          format(activityDateRange.from, "LLL dd, y")
                        )
                      ) : (
                        <span>Pick a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      initialFocus
                      mode="range"
                      defaultMonth={activityDateRange?.from}
                      selected={activityDateRange}
                      onSelect={(range) =>
                        setActivityDateRange(
                          range || { from: undefined, to: undefined }
                        )
                      }
                      numberOfMonths={2}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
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
    </div>
  )
}
