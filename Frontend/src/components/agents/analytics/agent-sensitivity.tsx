import { Button } from "@/components/ui/button"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form"
import { Slider } from "@/components/ui/slider"

const agentSensitivitySchema = z.object({
  postingRate: z.object({
    min: z.number().min(1).max(100),
    max: z.number().min(1).max(100),
  }),
})

const AgentSensitivity = () => {
  const form = useForm<z.infer<typeof agentSensitivitySchema>>({
    resolver: zodResolver(agentSensitivitySchema),
    defaultValues: {
      postingRate: { min: 1, max: 20 },
    },
  })

  const onSubmit = (data: z.infer<typeof agentSensitivitySchema>) => {
    console.log(data)
  }

  return (
    <div className="border rounded-lg p-4 h-fit">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Agent sensitivity</h3>

            <Button variant="outline">Save changes</Button>
          </div>

          <div className="flex flex-col gap-2 mt-4">
            <FormField
              control={form.control}
              name="postingRate"
              render={({ field }) => (
                <FormItem className="border rounded-lg p-3 bg-gray-50">
                  <FormLabel className="font-medium">Posting rate</FormLabel>
                  <FormDescription className="text-sm text-muted-foreground">
                    The amount of posts the agent makes per hour
                  </FormDescription>
                  <FormControl>
                    <Slider
                      value={[field.value.min, field.value.max]}
                      minStepsBetweenThumbs={1}
                      twoThumbs
                      previewValues
                      onValueChange={(value) => {
                        field.onChange({
                          min: value[0],
                          max: value[1],
                        })
                      }}
                      min={1}
                      max={20}
                      step={1}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        </form>
      </Form>
    </div>
  )
}

export default AgentSensitivity
